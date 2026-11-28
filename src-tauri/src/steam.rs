//! Steam download progress from actual library manifests.
use serde_json::{json,Value};
use std::{collections::{HashMap,HashSet},path::{Path,PathBuf},time::{Duration,Instant}};
fn pairs(text:&str)->Vec<(String,String)>{
    let mut tokens=Vec::new();let mut chars=text.chars();
    while let Some(c)=chars.next(){if c!='"'{continue;}let mut token=String::new();while let Some(c)=chars.next(){if c=='"'{break;}if c=='\\'{if let Some(next)=chars.next(){token.push(next);}}else{token.push(c);}}tokens.push(token);}
    tokens.windows(2).map(|p|(p[0].clone(),p[1].clone())).collect()
}
fn steam_path()->Option<PathBuf>{
    if let Some(path)=std::env::var_os("WOODS_ISLAND_STEAM_PATH"){return Some(path.into());}
    use windows::{core::w,Win32::System::Registry::*};
    unsafe{
        let mut value=[0u16;32768];
        let mut bytes=(value.len()*2) as u32;
        if RegGetValueW(HKEY_CURRENT_USER,w!("Software\\Valve\\Steam"),w!("SteamPath"),RRF_RT_REG_SZ,None,Some(value.as_mut_ptr().cast()),Some(&mut bytes)).is_ok(){
            let len=value.iter().position(|c|*c==0).unwrap_or(value.len());
            if len>0{return Some(PathBuf::from(String::from_utf16_lossy(&value[..len])));}
        }
        let mut bytes=(value.len()*2) as u32;
        if RegGetValueW(HKEY_LOCAL_MACHINE,w!("SOFTWARE\\WOW6432Node\\Valve\\Steam"),w!("InstallPath"),RRF_RT_REG_SZ,None,Some(value.as_mut_ptr().cast()),Some(&mut bytes)).is_ok(){
            let len=value.iter().position(|c|*c==0).unwrap_or(value.len());
            if len>0{return Some(PathBuf::from(String::from_utf16_lossy(&value[..len])));}
        }
    }
    None
}
/// Live state parsed from `<steam_root>/logs/content_log.txt`.
/// Steam often buffers `BytesDownloaded` in `appmanifest_*.acf` for minutes during large updates,
/// whereas `content_log.txt` records update start/state transitions and download rates in real time.
#[derive(Default,Debug)]
struct ContentLogState{
    /// Active appids -> true if currently staging/patching, false if downloading.
    active_apps:HashMap<String,bool>,
    progress:HashMap<String,LogProgress>,
    /// Latest reported network rate in bytes/sec (from `Current download rate: X Mbps` or `now X)`).
    rate_bps:f64,
}
#[derive(Default, Debug)]
struct LogProgress { download: (u64, u64), stage: (u64, u64) }

fn log_progress(line: &str, label: &str) -> (u64, u64) {
    line.split_once(label)
        .and_then(|(_, rest)| rest.split([',', ' ']).next())
        .and_then(|value| value.split_once('/'))
        .and_then(|(done, total)| Some((done.parse().ok()?, total.parse().ok()?)))
        .unwrap_or_default()
}
fn parse_content_log(root:&Path)->ContentLogState{
    use std::io::{Read,Seek,SeekFrom};
    let path=root.join("logs").join("content_log.txt");
    let Ok(mut file)=std::fs::File::open(&path)else{return ContentLogState::default();};
    let Ok(meta)=file.metadata()else{return ContentLogState::default();};
    if meta.modified().ok().and_then(|time| time.elapsed().ok()).is_some_and(|age| age > Duration::from_secs(900)) {
        return ContentLogState::default();
    }
    let len=meta.len();
    let tail_size=65_536u64;
    if len>tail_size{let _=file.seek(SeekFrom::Start(len-tail_size));}
    let mut buf=Vec::new();
    if file.read_to_end(&mut buf).is_err(){return ContentLogState::default();}
    let text=String::from_utf8_lossy(&buf);
    let mut state=ContentLogState::default();
    for line in text.lines().skip(usize::from(len > tail_size)){
        if let Some(rest)=line.split("AppID ").nth(1){
            let appid:String=rest.chars().take_while(|c|c.is_ascii_digit()).collect();
            if appid.is_empty(){continue;}
            if let Some(after)=rest.split("App update changed :").nth(1){
                let s=after.trim();
                if s.is_empty()||s.eq_ignore_ascii_case("None")||s.contains("Stopping") {
                    state.active_apps.remove(&appid);
                    state.progress.remove(&appid);
                }else if s.contains("Running Update")||s.contains("Downloading")||s.contains("Staging")||s.contains("Preallocating")||s.contains("Verifying")||s.contains("Committing"){
                    let previous = state.active_apps.get(&appid).copied().unwrap_or(false);
                    let only_stage=if s.contains("Downloading"){false}
                    else if s.contains("Staging")||s.contains("Committing")||s.contains("Verifying") { true }
                    else {previous};
                    state.active_apps.insert(appid,only_stage);
                }
            }else if rest.contains("finished update")||rest.contains("update canceled")||rest.contains("finished uninstall"){
                state.active_apps.remove(&appid);
                state.progress.remove(&appid);
            }else if let Some((_, counts)) = rest.split_once(" update started :") {
                let download = log_progress(counts, "download ");
                let stage = log_progress(counts, "stage ");
                state.active_apps.insert(appid.clone(), stage.1 > 0 && download.0 >= download.1);
                state.progress.insert(appid, LogProgress { download, stage });
            }
        }
        if let Some(after)=line.split("Current download rate:").nth(1){
            if let Some(num)=after.trim().split_whitespace().next().and_then(|s|s.parse::<f64>().ok()){
                if num.is_finite()&&num>=0.0{state.rate_bps=num*125_000.0;} // Mbps -> bytes/sec
            }
        }else if let Some(after)=line.split(", now ").nth(1){
            let cleaned=after.trim().trim_end_matches(')').trim();
            if let Some(num)=cleaned.split_whitespace().next().and_then(|s|s.parse::<f64>().ok()){
                if line.contains("number of download connections")&&num.is_finite()&&num>=0.0{state.rate_bps=num*125_000.0;}
            }
        }
    }
    state
}
const ACTIVITY_GRACE:Duration=Duration::from_secs(15);
struct Progress{bytes:u64,est_bytes:u64,total:u64,moved_at:Option<Instant>,staging:bool}
#[derive(Default)]pub struct Downloads{previous:HashMap<String,Progress>,last:Option<Instant>}
fn library_key(path:&Path)->String{path.to_string_lossy().replace('/',"\\").trim_end_matches('\\').to_lowercase()}
impl Downloads{
    pub fn poll(&mut self,enabled:bool)->(Vec<Value>,Vec<Value>){
        let isolated=crate::win::WindowManager::passive_qa()&&std::env::var_os("WOODS_ISLAND_STEAM_PATH").is_some();
        let running=isolated||crate::telemetry::running_processes().contains("steam.exe");
        if !enabled||!running{self.previous.clear();self.last=None;return(vec![],vec![]);}
        let Some(root)=steam_path()else{return(vec![],vec![]);};
        self.poll_root(root,Instant::now())
    }
    fn poll_root(&mut self,root:PathBuf,now:Instant)->(Vec<Value>,Vec<Value>){
        let elapsed=self.last.replace(now).map(|t|now.saturating_duration_since(t).as_secs_f64().max(0.01)).unwrap_or(1.);
        let log_state=parse_content_log(&root);
        let mut libraries=vec![root.join("steamapps")];
        if let Ok(text)=std::fs::read_to_string(root.join("steamapps/libraryfolders.vdf")){for(key,value)in pairs(&text){if key=="path"{libraries.push(PathBuf::from(value).join("steamapps"));}}}
        let mut unique=HashSet::new();libraries.retain(|path|unique.insert(library_key(path)));
        let mut active=Vec::new();let mut done=Vec::new();let mut observed=HashMap::new();
        for library in libraries{for file in std::fs::read_dir(&library).into_iter().flatten().flatten().take(3000){let path=file.path();if path.extension()!=Some(std::ffi::OsStr::new("acf")){continue;}let Ok(text)=std::fs::read_to_string(path)else{continue;};let data:HashMap<_,_>=pairs(&text).into_iter().collect();
            let get=|key:&str|data.get(key).cloned().unwrap_or_default();let number=|key:&str|get(key).parse::<u64>().unwrap_or(0);
            let appid=get("appid");if appid.is_empty(){continue;}let id=format!("steam:{appid}");let name=get("name");if name.is_empty()||observed.contains_key(&id){continue;}let target=library.join("common").join(get("installdir"));
            let log_active=log_state.active_apps.get(&appid).copied();
            let progress=log_state.progress.get(&appid);
            let read_progress=|done:&str,total:&str,from_log:Option<(u64,u64)>|{
                let sum=number(total);
                let (done,sum)=if sum==0 {from_log.unwrap_or_default()} else {(number(done),sum)};
                (done.min(sum),sum)
            };
            let (bytes,total)=read_progress("BytesDownloaded","BytesToDownload",progress.map(|p|p.download));
            let (staged,stage_total)=read_progress("BytesStaged","BytesToStage",progress.map(|p|p.stage));
            if total==0&&stage_total==0&&log_active.is_none(){continue;}
            let previous=self.previous.get(&id);let compatible=previous.filter(|p|p.total==total&&bytes>=p.bytes);
            let moved=compatible.is_some_and(|p|bytes>p.bytes);
            let flags=number("StateFlags");
            let paused_or_blocked=flags&(131072|8192|512|8388608)!=0;
            let staging=(flags&(2097152|4194304)!=0&&flags&(512|8388608)==0)
                ||(log_active==Some(true)&&!paused_or_blocked);
            let downloading=(flags&(1024|65536|1048576)!=0||log_active.is_some())&&!paused_or_blocked&&!staging;
            let moved_at=if moved||(downloading&&log_active.is_some()){Some(now)}else{compatible.and_then(|p|p.moved_at)};
            let recent=moved_at.is_some_and(|at|now.saturating_duration_since(at)<ACTIVITY_GRACE);
            let manifest_speed=compatible.map(|p|bytes.saturating_sub(p.bytes) as f64/elapsed).unwrap_or(0.);
            let speed=if staging{0.}else if manifest_speed>0.{manifest_speed}else if log_active.is_some(){log_state.rate_bps}else{0.};
            let prev_est=compatible.map(|p|p.est_bytes).unwrap_or(bytes);
            let est_bytes=if bytes>prev_est{
                bytes
            }else if downloading&&log_active.is_some()&&speed>0.&&total>0{
                // Integrate live log rate smoothly until Steam flushes appmanifest_*.acf
                let inc=(speed*elapsed).round().max(0.) as u64;
                prev_est.saturating_add(inc).min(total.saturating_sub(1)).max(bytes)
            }else{
                bytes.max(prev_est.min(total))
            };
            let reported_bytes=if staging{staged}else{est_bytes};
            let payload=json!({"id":id,"name":name,"path":target.to_string_lossy(),"size":reported_bytes,"total":if staging{(stage_total>0).then_some(stage_total)}else{(total>0).then_some(total)},"speed":speed,"phase":if staging{"staging"}else{"download"},"source":"steam","icon":null});
            if staging||((total==0||bytes<total)&&downloading&&(recent||log_active.is_some())){active.push(payload);}
            else if flags&4!=0&&flags&(256|1024|65536|1048576|8388608)==0&&bytes==total&&compatible.is_some_and(|p|p.staging||p.bytes<p.total&&p.moved_at.is_some()){done.push(payload);}
            observed.insert(id,Progress{bytes,est_bytes,total,moved_at,staging});
        }}self.previous=observed;(active,done)
    }
}
#[cfg(test)]mod tests{use super::*;
    #[test]fn active_update_has_totals_before_the_first_manifest_write(){
        let root=fixture();let now=Instant::now();let mut d=Downloads::default();
        let path=root.join("steamapps/appmanifest_42.acf");
        std::fs::write(&path,"\"AppState\" { \"appid\" \"42\" \"name\" \"QA game\" \"installdir\" \"qa\" \"StateFlags\" \"4\" }").unwrap();
        std::fs::create_dir_all(root.join("logs")).unwrap();
        std::fs::write(root.join("logs/content_log.txt"),"AppID 42 update started : download 0/6002603840, store 0/0, reuse 0/640052943, delta 0/0, stage 0/7750878376\nAppID 42 App update changed : Running Update,Downloading,Staging,\nCurrent download rate: 184.599 Mbps\n").unwrap();
        let active=d.poll_root(root.clone(),now).0;
        assert_eq!(active[0]["phase"],"download");
        assert_eq!(active[0]["total"],6_002_603_840u64);
        std::fs::remove_dir_all(root).unwrap();
    }
    #[test]fn downloaded_bytes_do_not_finish_a_game_while_steam_is_staging_it(){
        let root=fixture();let now=Instant::now();let mut d=Downloads::default();
        write(&root,400,1024);d.poll_root(root.clone(),now);
        write(&root,500,2097152|1024);let (active,done)=d.poll_root(root.clone(),now+Duration::from_secs(1));
        assert!(done.is_empty());assert_eq!(active[0]["phase"],"staging");assert!(active[0]["total"].is_null());
        let manifest=root.join("steamapps/appmanifest_42.acf");
        let text=std::fs::read_to_string(&manifest).unwrap().replace("}","\"BytesToStage\" \"1000\" \"BytesStaged\" \"450\" }");std::fs::write(&manifest,text).unwrap();
        let active=d.poll_root(root.clone(),now+Duration::from_secs(2)).0;assert_eq!(active[0]["total"],1000);assert_eq!(active[0]["size"],450);assert_eq!(active[0]["speed"],0.);
        write(&root,500,4);assert_eq!(d.poll_root(root.clone(),now+Duration::from_secs(3)).1.len(),1);assert!(d.poll_root(root.clone(),now+Duration::from_secs(4)).1.is_empty());
        std::fs::remove_dir_all(root).unwrap();
    }
    fn fixture()->PathBuf{static SEQUENCE:std::sync::atomic::AtomicU64=std::sync::atomic::AtomicU64::new(0);let root=std::env::temp_dir().join("woodscorp_obs/fixtures").join(format!("steam-{}-{}-{}",std::process::id(),crate::media::now_ms(),SEQUENCE.fetch_add(1,std::sync::atomic::Ordering::Relaxed)));std::fs::create_dir_all(root.join("steamapps")).unwrap();root}
    fn write(root:&Path,bytes:u64,flags:u64){std::fs::write(root.join("steamapps/appmanifest_42.acf"),format!("\"AppState\" {{ \"appid\" \"42\" \"name\" \"Test\" \"installdir\" \"test\" \"BytesToDownload\" \"500\" \"BytesDownloaded\" \"{bytes}\" \"StateFlags\" \"{flags}\" }}")).unwrap();}
    #[test]fn queued_and_stale_counters_are_not_transfers(){let root=fixture();let now=Instant::now();let mut d=Downloads::default();write(&root,100,518);assert!(d.poll_root(root.clone(),now).0.is_empty());assert!(d.poll_root(root.clone(),now+Duration::from_secs(1)).0.is_empty());write(&root,100,1574);assert!(d.poll_root(root.clone(),now+Duration::from_secs(2)).0.is_empty());std::fs::remove_dir_all(root).unwrap();}
    #[test]fn only_measured_transfer_completes_and_stalls_expire(){let root=fixture();let now=Instant::now();let mut d=Downloads::default();write(&root,100,1024);d.poll_root(root.clone(),now);write(&root,200,1024);let active=d.poll_root(root.clone(),now+Duration::from_secs(1)).0;assert_eq!(active.len(),1);assert_eq!(active[0]["speed"],100.);assert!(d.poll_root(root.clone(),now+Duration::from_secs(17)).0.is_empty());write(&root,300,1024|131072);assert!(d.poll_root(root.clone(),now+Duration::from_secs(18)).0.is_empty());write(&root,400,1024);assert_eq!(d.poll_root(root.clone(),now+Duration::from_secs(19)).0.len(),1);write(&root,500,4);assert_eq!(d.poll_root(root.clone(),now+Duration::from_secs(20)).1.len(),1);assert!(d.poll_root(root.clone(),now+Duration::from_secs(21)).1.is_empty());std::fs::remove_dir_all(root).unwrap();}
    #[test]fn equivalent_library_paths_and_duplicate_apps_do_not_double_count(){assert_eq!(library_key(Path::new("E:/Steam/steamapps/")),library_key(Path::new("e:\\STEAM\\steamapps")));let root=fixture();let extra=root.join("other/steamapps");std::fs::create_dir_all(&extra).unwrap();let vdf=format!("\"libraryfolders\" {{ \"path\" \"{}\" }}",root.join("other").to_string_lossy().replace('\\',"\\\\"));std::fs::write(root.join("steamapps/libraryfolders.vdf"),vdf).unwrap();let now=Instant::now();let mut d=Downloads::default();write(&root,100,1024);std::fs::copy(root.join("steamapps/appmanifest_42.acf"),extra.join("appmanifest_42.acf")).unwrap();d.poll_root(root.clone(),now);write(&root,200,1024);std::fs::copy(root.join("steamapps/appmanifest_42.acf"),extra.join("appmanifest_42.acf")).unwrap();assert_eq!(d.poll_root(root.clone(),now+Duration::from_secs(1)).0.len(),1);std::fs::remove_dir_all(root).unwrap();}
    #[test]fn manifest_preserves_unicode_and_windows_paths(){let p=pairs(r#""AppState" { "name" "Игра" "path" "E:\\Games\\Steam" "BytesDownloaded" "120" }"#);assert!(p.contains(&("name".into(),"Игра".into())));assert!(p.contains(&("path".into(),"E:\\Games\\Steam".into())));assert!(p.contains(&("BytesDownloaded".into(),"120".into())));}
    #[test]fn content_log_tracks_active_update_before_manifest_flushes(){
        let root=fixture();let now=Instant::now();let mut d=Downloads::default();
        std::fs::create_dir_all(root.join("logs")).unwrap();
        std::fs::write(root.join("steamapps/appmanifest_730.acf"),"\"AppState\" { \"appid\" \"730\" \"name\" \"Counter-Strike 2\" \"installdir\" \"Counter-Strike Global Offensive\" \"BytesToDownload\" \"6002603840\" \"BytesDownloaded\" \"0\" \"StateFlags\" \"1030\" }").unwrap();
        std::fs::write(root.join("logs/content_log.txt"),"[2026-11-28 08:43:52] AppID 730 App update changed : Running Update,Downloading,Staging,\n[2026-11-28 08:45:00] Current download rate: 160.0 Mbps\n").unwrap();
        let active=d.poll_root(root.clone(),now).0;
        assert_eq!(active.len(),1);
        assert_eq!(active[0]["name"],"Counter-Strike 2");
        assert!(active[0]["speed"].as_f64().unwrap()>19_000_000.0);
        let active2=d.poll_root(root.clone(),now+Duration::from_secs(2)).0;
        assert!(active2[0]["size"].as_u64().unwrap()>active[0]["size"].as_u64().unwrap());
        // Once Steam logs finished update, it disappears cleanly even if manifest is still stale
        std::fs::write(root.join("logs/content_log.txt"),"[2026-11-28 08:49:00] AppID 730 App update changed : None\n[2026-11-28 08:49:00] AppID 730 finished update\n").unwrap();
        std::fs::write(root.join("steamapps/appmanifest_730.acf"),"\"AppState\" { \"appid\" \"730\" \"name\" \"Counter-Strike 2\" \"installdir\" \"Counter-Strike Global Offensive\" \"BytesToDownload\" \"6002603840\" \"BytesDownloaded\" \"6002603840\" \"StateFlags\" \"4\" }").unwrap();
        let (active3,done3)=d.poll_root(root.clone(),now+Duration::from_secs(3));
        assert!(active3.is_empty());assert_eq!(done3.len(),1);
        std::fs::remove_dir_all(root).unwrap();
    }
}
