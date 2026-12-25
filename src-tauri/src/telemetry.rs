//! Read-only Windows privacy, battery, keyboard and Downloads telemetry.
use serde_json::{json,Value};
use std::{collections::{HashMap,HashSet},path::{Path,PathBuf},sync::{Arc,Mutex},time::{Duration,Instant,SystemTime}};
use tauri::Emitter;
use windows::{core::{PCWSTR,PWSTR},Win32::{
    Foundation::{CloseHandle,ERROR_SUCCESS,FILETIME},
    Globalization::{GetLocaleInfoW,LOCALE_SISO639LANGNAME},
    System::{Registry::*,Power::{GetSystemPowerStatus,SYSTEM_POWER_STATUS},Diagnostics::ToolHelp::*,Threading::{GetProcessTimes,OpenProcess,PROCESS_NAME_FORMAT,PROCESS_QUERY_LIMITED_INFORMATION,QueryFullProcessImageNameW}},
    UI::{Input::KeyboardAndMouse::{GetKeyboardLayout,GetKeyState,VK_CAPITAL},Shell::{SHGetKnownFolderPath,FOLDERID_Downloads,KF_FLAG_DEFAULT},WindowsAndMessaging::{GetForegroundWindow,GetWindowThreadProcessId}},
}};

pub fn caps()->bool{unsafe{GetKeyState(VK_CAPITAL.0 as i32)&1!=0}}
pub fn layout()->String{
    unsafe{
        let foreground=GetForegroundWindow();let thread=GetWindowThreadProcessId(foreground,None);
        let id=GetKeyboardLayout(thread).0 as usize as u32&0xffff;
        let mut value=[0u16;32];let count=GetLocaleInfoW(id,LOCALE_SISO639LANGNAME,Some(&mut value));
        if count>1{String::from_utf16_lossy(&value[..count as usize-1]).to_uppercase()}else{String::new()}
    }
}
fn power_payload(status:SYSTEM_POWER_STATUS)->Option<Value>{
    if status.BatteryFlag&128!=0 || status.BatteryLifePercent>100{return None;}
    Some(json!({"percent":status.BatteryLifePercent,"plugged":status.ACLineStatus==1,"charging":status.BatteryFlag&8!=0,"saver":status.SystemStatusFlag==1,"remainingSeconds":if status.BatteryLifeTime==u32::MAX{None}else{Some(status.BatteryLifeTime)}}))
}
pub fn battery()->Option<Value>{let mut status=SYSTEM_POWER_STATUS::default();unsafe{GetSystemPowerStatus(&mut status).ok()?;}power_payload(status)}

struct Key(HKEY);
impl Drop for Key{fn drop(&mut self){unsafe{let _=RegCloseKey(self.0);}}}
fn open_key(parent:HKEY,name:&str)->Option<Key>{
    let name:Vec<u16>=name.encode_utf16().chain(Some(0)).collect();let mut key=HKEY::default();
    let status=unsafe{RegOpenKeyExW(parent,PCWSTR(name.as_ptr()),0,KEY_READ,&mut key)};
    if status==ERROR_SUCCESS{Some(Key(key))}else{None}
}
fn children(key:HKEY)->Vec<String>{
    let mut result=Vec::new();
    for index in 0..10000 {
        let mut name=[0u16;512];let mut len=name.len() as u32;
        let status=unsafe{RegEnumKeyExW(key,index,PWSTR(name.as_mut_ptr()),&mut len,None,PWSTR::null(),None,None)};
        if status!=ERROR_SUCCESS{break;}
        result.push(String::from_utf16_lossy(&name[..len as usize]));
    }
    result
}
fn timestamp(key:HKEY,name:&str)->Option<u64>{
    let name:Vec<u16>=name.encode_utf16().chain(Some(0)).collect();let mut number=0u64;let mut size=8;
    let status=unsafe{RegGetValueW(key,None,PCWSTR(name.as_ptr()),RRF_RT_REG_QWORD,None,Some((&mut number as *mut u64).cast()),Some(&mut size))};
    if status==ERROR_SUCCESS&&size==8{Some(number)}else{None}
}
#[derive(Clone,Debug)]
struct RunningProcess{
    name:String,
    full_path:Option<String>,
    started_filetime:Option<u64>,
}
fn filetime_to_u64(ft:FILETIME)->u64{((ft.dwHighDateTime as u64)<<32)|(ft.dwLowDateTime as u64)}
fn normalize_win_path(raw:&str)->String{
    raw.trim().replace('#',"\\").replace('/',"\\").trim_start_matches(r"\\?\").to_lowercase()
}
fn query_process_info(pid:u32)->(Option<String>,Option<u64>){
    unsafe{
        let Ok(handle)=OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION,false,pid)else{return(None,None);};
        let mut buf=[0u16;1024];
        let mut len=buf.len() as u32;
        let path=if QueryFullProcessImageNameW(handle,PROCESS_NAME_FORMAT(0),PWSTR(buf.as_mut_ptr()),&mut len).is_ok()&&len>0{
            Some(normalize_win_path(&String::from_utf16_lossy(&buf[..len as usize])))
        }else{None};
        let (mut created,mut exit,mut kernel,mut user)=(FILETIME::default(),FILETIME::default(),FILETIME::default(),FILETIME::default());
        let started=if GetProcessTimes(handle,&mut created,&mut exit,&mut kernel,&mut user).is_ok(){
            let t=filetime_to_u64(created);
            (t>0).then_some(t)
        }else{None};
        let _=CloseHandle(handle);
        (path,started)
    }
}
fn running_process_details()->Vec<RunningProcess>{
    unsafe{
        let Ok(snapshot)=CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS,0)else{return vec![];};
        let mut item=PROCESSENTRY32W::default();item.dwSize=std::mem::size_of::<PROCESSENTRY32W>() as u32;
        let mut result=Vec::new();
        if Process32FirstW(snapshot,&mut item).is_ok(){loop{
            let count=item.szExeFile.iter().position(|c|*c==0).unwrap_or(item.szExeFile.len());
            let name=String::from_utf16_lossy(&item.szExeFile[..count]).to_lowercase();
            let (full_path,started_filetime)=query_process_info(item.th32ProcessID);
            result.push(RunningProcess{name,full_path,started_filetime});
            if Process32NextW(snapshot,&mut item).is_err(){break;}
        }}
        let _=CloseHandle(snapshot);result
    }
}
pub(crate) fn running_processes()->HashSet<String>{
    unsafe{
        let Ok(snapshot)=CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS,0)else{return HashSet::new();};
        let mut item=PROCESSENTRY32W::default();item.dwSize=std::mem::size_of::<PROCESSENTRY32W>() as u32;
        let mut result=HashSet::new();
        if Process32FirstW(snapshot,&mut item).is_ok(){loop{
            let count=item.szExeFile.iter().position(|c|*c==0).unwrap_or(item.szExeFile.len());
            result.insert(String::from_utf16_lossy(&item.szExeFile[..count]).to_lowercase());
            if Process32NextW(snapshot,&mut item).is_err(){break;}
        }}
        let _=CloseHandle(snapshot);result
    }
}
fn consent_entry_active(entry_path:&str,start_time:u64,stop_time:Option<u64>,processes:&[RunningProcess])->bool{
    if start_time==0||stop_time!=Some(0){return false;}
    let normalized=normalize_win_path(entry_path);
    let executable=Path::new(&normalized).file_name().map(|s|s.to_string_lossy().to_lowercase()).unwrap_or_default();
    if executable.is_empty(){return false;}
    let mut saw_same_exe_with_path=false;
    let mut saw_same_exe_opaque=false;
    for proc in processes{
        if proc.full_path.as_deref()==Some(normalized.as_str()){
            // Allow up to 2s clock jitter between process creation and ConsentStore timestamp,
            // while rejecting stale entries left behind by crashes/reboots before this process started.
            if proc.started_filetime.is_none_or(|started|started<=start_time.saturating_add(20_000_000)){
                return true;
            }
            saw_same_exe_with_path=true;
            continue;
        }
        if proc.name==executable{
            if proc.full_path.is_some(){saw_same_exe_with_path=true;}else{saw_same_exe_opaque=true;}
        }
    }
    saw_same_exe_opaque&&!saw_same_exe_with_path
}
fn display_app(raw:&str)->String{
    let normalized=raw.replace('#',"\\");let name=Path::new(&normalized).file_name().map(|n|n.to_string_lossy().into_owned()).unwrap_or_else(||normalized.clone());
    let lower=name.to_lowercase();
    for (token,label) in [("ayugram","AyuGram"),("telegram","Telegram"),("discord","Discord"),("chrome","Chrome"),("msedge","Edge"),("opera","Opera"),("firefox","Firefox"),("yandex","Яндекс"),("obs","OBS Studio"),("camera","Камера Windows"),("woods-island","Woods Island"),("zoom","Zoom"),("teams","Teams")]{if lower.contains(token){return label.into();}}
    name.trim_end_matches(".exe").to_owned()
}
fn capability(kind:&str,processes:&[RunningProcess])->Vec<String>{
    let Some(key)=open_key(HKEY_CURRENT_USER,&format!("Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\{kind}"))else{return vec![];};
    let mut result=HashSet::new();
    for name in children(key.0){
        if name=="NonPackaged"{
            let Some(nonpackaged)=open_key(key.0,&name)else{continue;};
            for app_name in children(nonpackaged.0){
                let Some(app)=open_key(nonpackaged.0,&app_name)else{continue;};
                let start=timestamp(app.0,"LastUsedTimeStart").unwrap_or(0);
                let stop=timestamp(app.0,"LastUsedTimeStop");
                if consent_entry_active(&app_name,start,stop,processes){result.insert(display_app(&app_name));}
            }
        }else if let Some(app)=open_key(key.0,&name){
            if timestamp(app.0,"LastUsedTimeStart").unwrap_or(0)>0&&timestamp(app.0,"LastUsedTimeStop")==Some(0){result.insert(display_app(&name));}
        }
    }
    let mut result:Vec<String>=result.into_iter().collect();result.sort();result
}
pub fn privacy()->Value{let processes=running_process_details();json!({"mic":capability("microphone",&processes),"cam":capability("webcam",&processes)})}
pub fn snapshot()->Value{json!({"privacy":privacy(),"battery":battery(),"layout":layout(),"capsLock":caps(),"vdesk":virtual_desktop()})}

pub fn virtual_desktop()->Option<Value>{
    let key=open_key(HKEY_CURRENT_USER,"Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VirtualDesktops")?;
    let binary=|name:&str|->Option<Vec<u8>>{let name:Vec<u16>=name.encode_utf16().chain(Some(0)).collect();let mut data=vec![0u8;4096];let mut size=data.len() as u32;let status=unsafe{RegGetValueW(key.0,None,PCWSTR(name.as_ptr()),RRF_RT_REG_BINARY,None,Some(data.as_mut_ptr().cast()),Some(&mut size))};if status!=ERROR_SUCCESS{return None;}data.truncate(size as usize);Some(data)};
    let ids=binary("VirtualDesktopIDs")?;let current=binary("CurrentVirtualDesktop")?;
    if current.len()!=16||ids.len()%16!=0{return None;}
    let index=ids.chunks_exact(16).position(|id|id==current)?;
    let guid=windows::core::GUID::from_values(u32::from_le_bytes(current[0..4].try_into().ok()?),u16::from_le_bytes(current[4..6].try_into().ok()?),u16::from_le_bytes(current[6..8].try_into().ok()?),current[8..16].try_into().ok()?);
    let name=open_key(key.0,&format!("{{{guid:?}}}")).and_then(|desktop|{
        let mut data=[0u16;512];let mut bytes=(data.len()*2) as u32;
        let status=unsafe{RegGetValueW(desktop.0,None,windows::core::w!("Name"),RRF_RT_REG_SZ,None,Some(data.as_mut_ptr().cast()),Some(&mut bytes))};
        if status==ERROR_SUCCESS{let count=data.iter().position(|c|*c==0).unwrap_or(data.len());Some(String::from_utf16_lossy(&data[..count]))}else{None}
    }).unwrap_or_default();
    Some(json!({"index":index+1,"count":ids.len()/16,"name":name}))
}

fn default_downloads_folder()->Option<PathBuf>{
    unsafe{
        let path=SHGetKnownFolderPath(&FOLDERID_Downloads,KF_FLAG_DEFAULT,None).ok()?;
        let value=path.to_string().ok().map(PathBuf::from);windows::Win32::System::Com::CoTaskMemFree(Some(path.0.cast()));value
    }
}
fn parse_firefox_prefs_download_dir(text:&str)->Option<PathBuf>{
    for line in text.lines(){
        let trimmed=line.trim();
        let Some(rest)=trimmed.strip_prefix("user_pref(\"browser.download.dir\"")else{continue;};
        let Some((_,after_comma))=rest.split_once(',')else{continue;};
        let raw=after_comma.trim().trim_end_matches(");").trim();
        if let Ok(decoded)=serde_json::from_str::<String>(raw){
            let cleaned=decoded.trim();
            if !cleaned.is_empty(){return Some(PathBuf::from(cleaned));}
        }
    }
    None
}
fn parse_chromium_prefs_download_dir(text:&str)->Option<PathBuf>{
    let parsed:Value=serde_json::from_str(text).ok()?;
    let dir=parsed.get("download")?.get("default_directory")?.as_str()?.trim();
    if dir.is_empty(){None}else{Some(PathBuf::from(dir))}
}
fn discover_browser_download_folders()->Vec<PathBuf>{
    let mut found=Vec::new();
    if let Some(roaming)=std::env::var_os("APPDATA").map(PathBuf::from){
        for profiles in [
            roaming.join("Mozilla\\Firefox\\Profiles"),
            roaming.join("zen\\Profiles"),
            roaming.join("librewolf\\Profiles"),
            roaming.join("Waterfox\\Profiles"),
            roaming.join("Floorp\\Profiles"),
        ]{
            if let Ok(entries)=std::fs::read_dir(&profiles){
                for entry in entries.flatten().take(16){
                    let prefs=entry.path().join("prefs.js");
                    if let Ok(text)=std::fs::read_to_string(&prefs){
                        if let Some(dir)=parse_firefox_prefs_download_dir(&text){found.push(dir);}
                    }
                }
            }
        }
        for opera in [
            roaming.join("Opera Software\\Opera Stable\\Preferences"),
            roaming.join("Opera Software\\Opera GX Stable\\Preferences"),
        ]{
            if let Ok(text)=std::fs::read_to_string(&opera){
                if let Some(dir)=parse_chromium_prefs_download_dir(&text){found.push(dir);}
            }
        }
    }
    if let Some(dl)=default_downloads_folder(){
        let tg=dl.join("Telegram Desktop");
        if tg.is_dir(){found.push(tg);}
    }
    if let Some(local)=std::env::var_os("LOCALAPPDATA").map(PathBuf::from){
        for user_data in [
            local.join("Google\\Chrome\\User Data"),
            local.join("Microsoft\\Edge\\User Data"),
            local.join("Yandex\\YandexBrowser\\User Data"),
            local.join("BraveSoftware\\Brave-Browser\\User Data"),
            local.join("Vivaldi\\User Data"),
        ]{
            if let Ok(entries)=std::fs::read_dir(&user_data){
                for entry in entries.flatten().take(24){
                    let name=entry.file_name().to_string_lossy().into_owned();
                    if name!="Default"&&!name.starts_with("Profile "){continue;}
                    let prefs=entry.path().join("Preferences");
                    if let Ok(text)=std::fs::read_to_string(&prefs){
                        if let Some(dir)=parse_chromium_prefs_download_dir(&text){found.push(dir);}
                    }
                }
            }
        }
    }
    found
}
fn folder_key(path:&Path)->String{path.to_string_lossy().replace('/',"\\").trim_end_matches('\\').to_lowercase()}
fn resolve_firefox_part_name(part_name:&str,part_created:Option<SystemTime>,siblings:&[(String,u64,Option<SystemTime>,bool)])->Option<String>{
    let stem=part_name.strip_suffix(".part").or_else(||part_name.strip_suffix(".PART"))?;
    let part_ext=Path::new(stem).extension().map(|e|e.to_string_lossy().to_lowercase());
    // Firefox creates an empty placeholder with the true filename alongside `<random>.<ext>.part`.
    let mut best:Option<(u128,String)>=None;
    for (sib_name,sib_size,sib_created,sib_partial) in siblings{
        if *sib_partial||*sib_size!=0||sib_name==part_name||sib_name==stem{continue;}
        let sib_ext=Path::new(sib_name).extension().map(|e|e.to_string_lossy().to_lowercase());
        if part_ext.is_some()&&sib_ext!=part_ext{continue;}
        let delta=match (part_created,*sib_created){
            (Some(a),Some(b))=>a.duration_since(b).or_else(|_|b.duration_since(a)).map(|d|d.as_millis()).unwrap_or(u128::MAX),
            _=>0,
        };
        if delta<=10_000&&best.as_ref().is_none_or(|(best_d,_)|delta<*best_d){
            best=Some((delta,sib_name.clone()));
        }
    }
    best.map(|(_,name)|name)
}
fn glob(pattern:&str,name:&str)->bool{
    let pattern:Vec<char>=pattern.to_lowercase().chars().collect();let name:Vec<char>=name.to_lowercase().chars().collect();
    let(mut p,mut n)=(0,0);let mut star=None;let mut retry=0;
    while n<name.len(){
        if p<pattern.len()&&(pattern[p]=='?'||pattern[p]==name[n]){p+=1;n+=1;}
        else if p<pattern.len()&&pattern[p]=='*'{star=Some(p);p+=1;retry=n;}
        else if let Some(at)=star{p=at+1;retry+=1;n=retry;}
        else{return false;}
    }
    while p<pattern.len()&&pattern[p]=='*'{p+=1;}p==pattern.len()
}
fn ignored(name:&str,settings:&Value)->bool{
    let lower=name.to_lowercase();
    lower.ends_with(".tmp")||lower.ends_with(".temp")||settings["downloadsIgnore"].as_array().map(|rules|rules.iter().filter_map(Value::as_str).any(|rule|glob(rule,name))).unwrap_or(false)
}
fn partial_name(name:&str)->Option<String>{
    let lower=name.to_lowercase();for suffix in PARTIAL_SUFFIXES{if lower.ends_with(suffix){return Some(name[..name.len()-suffix.len()].to_owned());}}None
}
const PARTIAL_SUFFIXES: [&str;12] = [".crdownload",".part",".partial",".download",".opdownload",".fdmdownload",".aria2",".!qb",".!ut",".!bt",".bc!",".~"];
#[derive(Clone,Debug)]
struct FileState{size:u64,modified:Option<SystemTime>,created:Option<SystemTime>,stable:u8,done:bool,moved_at:Option<Instant>,owner:crate::file_owners::FileOwner}
struct Downloads{folders:Vec<PathBuf>,cached_browsers:(Option<Instant>,Vec<PathBuf>),rules:Value,files:HashMap<PathBuf,FileState>,last:Instant,owners:crate::file_owners::Queue,cached_clients:(Option<Instant>,bool)}
impl Downloads{
    fn new()->Self{Self{folders:Vec::new(),cached_browsers:(None,Vec::new()),rules:Value::Null,files:HashMap::new(),last:Instant::now(),owners:crate::file_owners::Queue::new(),cached_clients:(None,false)}}
    fn watch_folders(&mut self,settings:&Value,now:Instant)->Vec<PathBuf>{
        if let Some(path)=settings["downloadsDir"].as_str().filter(|s|!s.trim().is_empty()){
            return vec![PathBuf::from(path)];
        }
        if self.cached_browsers.0.is_none_or(|at|now.saturating_duration_since(at)>=Duration::from_secs(30)){
            self.cached_browsers=(Some(now),discover_browser_download_folders());
        }
        let mut dirs=Vec::new();
        let mut seen=HashSet::new();
        for candidate in default_downloads_folder().into_iter().chain(self.cached_browsers.1.iter().cloned()){
            if candidate.is_dir()&&seen.insert(folder_key(&candidate)){
                dirs.push(candidate);
                if dirs.len()>=8{break;}
            }
        }
        dirs
    }
    fn poll(&mut self,settings:&Value)->(Vec<Value>,Vec<Value>){
        self.poll_at(settings,Instant::now())
    }
    fn poll_at(&mut self,settings:&Value,now:Instant)->(Vec<Value>,Vec<Value>){
        let clients_running = if self.cached_clients.0.is_none_or(|at|now.saturating_duration_since(at) >= Duration::from_secs(4)) {
            let found = running_processes().iter().any(|name|crate::file_owners::torrent_client(name));
            self.cached_clients = (Some(now), found);
            found
        } else {
            self.cached_clients.1
        };
        self.poll_at_with_clients(settings,now,clients_running)
    }
    fn poll_at_with_clients(&mut self,settings:&Value,now:Instant,clients_running:bool)->(Vec<Value>,Vec<Value>){
        let folders=self.watch_folders(settings,now);let first=folders!=self.folders||self.rules!=settings["downloadsIgnore"];
        if first{self.files.clear();self.folders=folders.clone();self.rules=settings["downloadsIgnore"].clone();}
        for reply in self.owners.drain(){if let Some(file)=self.files.get_mut(&reply.path){crate::file_owners::Queue::apply(reply,&mut file.owner,now);}}
        let elapsed=now.saturating_duration_since(self.last).as_secs_f64().max(0.001);self.last=now;
        if folders.is_empty(){return(vec![],vec![]);}
        let mut observed=HashMap::new();let mut active=Vec::new();let mut completed=Vec::new();let mut candidates=Vec::new();
        for folder in &folders{
            let Ok(entries)=std::fs::read_dir(folder)else{continue;};
            let mut folder_siblings:Vec<(String,u64,Option<SystemTime>,bool)>=Vec::new();
            let mut folder_candidates=Vec::new();
            for entry in entries.flatten().take(20000){
                let path=entry.path();let Ok(kind)=entry.file_type()else{continue;};if !kind.is_file()||kind.is_symlink(){continue;}
                let name=entry.file_name().to_string_lossy().into_owned();if ignored(&name,settings){continue;}
                let partial=partial_name(&name);
                // Windows directory entries can retain size zero until a writer closes its handle.
                // Query live files directly; keep the cheap directory metadata for the old baseline.
                let live=partial.is_some()||self.files.get(&path).is_some_and(|file|!file.done||file.owner.torrent)||(!first&&!self.files.contains_key(&path));
                let Ok(metadata)=(if live{std::fs::metadata(&path)}else{entry.metadata()})else{continue;};
                let size=metadata.len();let modified=metadata.modified().ok();let created=metadata.created().ok();
                if size==0||partial.is_some(){folder_siblings.push((name.clone(),size,created,partial.is_some()));}
                let direct=self.files.get(&path).filter(|p|p.created==created&&size>=p.size);
                // Preserve ownership when a client removes its temporary extension after finishing.
                let renamed=if direct.is_none()&&partial.is_none(){PARTIAL_SUFFIXES.iter().find_map(|suffix|{
                    let old=folder.join(format!("{name}{suffix}"));self.files.get(&old).filter(|p|p.created==created&&size>=p.size&&!old.exists())
                })}else{None};
                let previous=direct.or(renamed);
                let changed=previous.map(|p|p.size!=size||p.modified!=modified).unwrap_or(true);
                let stable=if changed{0}else{previous.map(|p|p.stable.saturating_add(1)).unwrap_or(0)};
                let done=previous.map(|p|p.done&&!changed).unwrap_or(first&&partial.is_none());
                let moved_at=if previous.is_some_and(|p|size>p.size){Some(now)}else{previous.filter(|p|size>=p.size).and_then(|p|p.moved_at)};
                let mut owner=previous.map(|p|p.owner.clone()).unwrap_or_else(||crate::file_owners::FileOwner::new(now));
                if renamed.is_some(){owner.renamed(now);}
                let moving=moved_at.is_some_and(|at|now.saturating_duration_since(at)<Duration::from_secs(15));
                if (!done&&partial.is_none())||(partial.is_some()&&moving){folder_candidates.push((path.clone(),name,partial,moving,previous.map(|p|size.saturating_sub(p.size) as f64/elapsed).unwrap_or(0.),created));}
                observed.insert(path,FileState{size,modified,created,stable,done,moved_at,owner});
            }
            for (path,name,mut partial,moving,speed,created) in folder_candidates{
                if name.to_lowercase().ends_with(".part"){
                    if let Some(real)=resolve_firefox_part_name(&name,created,&folder_siblings){
                        partial=Some(real);
                    }
                }
                candidates.push((path,name,partial,moving,speed));
            }
        }
        // First inspect new lifecycles, then refresh old ones; a large torrent cannot starve new downloads.
        candidates.sort_by_key(|(path,..)|!observed[path].owner.priority());
        for (path,..) in &candidates{let file=observed.get_mut(path).unwrap();self.owners.inspect(path,file.created,&mut file.owner,now,clients_running);}
        let show_torrents=settings["downloadsTorrents"].as_bool().unwrap_or(false);
        for (path,name,partial,moving,speed) in candidates{
            let file=observed.get_mut(&path).unwrap();let hidden=file.owner.torrent&&!show_torrents;let waiting=file.owner.waiting(now);
            if moving&&(partial.is_some()||file.owner.writing())&&!hidden&&!waiting{
                active.push(json!({"id":path.to_string_lossy(),"path":path.to_string_lossy(),"name":partial.as_ref().unwrap_or(&name),"size":file.size,"total":null,"speed":speed,"icon":null}));
            }
            if partial.is_none()&&!file.done&&file.stable>=2&&!waiting{
                // A delayed/failed check or a non-torrent writer cannot confirm
                // completion. Require recent evidence that the file is closed.
                let closed=file.owner.current==crate::file_owners::Ownership::Closed&&file.owner.fresh(now);
                if closed{
                    file.done=true;
                    if !hidden{
                        let icon=crate::system::icon(&path.to_string_lossy());
                        completed.push(json!({"id":path.to_string_lossy(),"path":path.to_string_lossy(),"name":name,"size":file.size,"title":null,"icon":icon}));
                    }
                }
            }
        }
        self.files=observed;active.sort_by(|a,b|a["name"].as_str().cmp(&b["name"].as_str()));(active,completed)
    }
}

static DOWNLOAD_SNAPSHOT: Mutex<Option<Value>> = Mutex::new(None);
pub fn downloads_snapshot() -> Value { DOWNLOAD_SNAPSHOT.lock().unwrap_or_else(|e|e.into_inner()).clone().unwrap_or_else(||json!([])) }

static PRIVACY_SNAPSHOT: Mutex<Option<Value>> = Mutex::new(None);
pub fn cached_privacy() -> Option<Value> {
    PRIVACY_SNAPSHOT.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

pub fn start(app:tauri::AppHandle,state:Arc<crate::AppState>){
    let downloads_app=app.clone();let downloads_state=state.clone();
    let _ = std::thread::Builder::new().name("woods-downloads".into()).spawn(move||{
        let mut tracker=Downloads::new();let mut steam=crate::steam::Downloads::default();let mut epic=crate::epic::Downloads::default();
        loop{
            let (show_dl, show_steam, show_epic, dl_settings) = {
                let s = downloads_state.settings.lock().unwrap();
                (
                    s["showDownloads"].as_bool().unwrap_or(true),
                    s["steamDownloads"].as_bool().unwrap_or(true),
                    s["epicDownloads"].as_bool().unwrap_or(true),
                    json!({
                        "downloadsDir": s["downloadsDir"],
                        "downloadsIgnore": s["downloadsIgnore"],
                        "downloadsTorrents": s["downloadsTorrents"]
                    })
                )
            };
            let (mut active, mut completed) = if show_dl { tracker.poll(&dl_settings) } else { (vec![], vec![]) };
            if show_steam {
                let (steam_active,steam_done)=steam.poll(true);
                active.extend(steam_active);completed.extend(steam_done);
            }
            if show_epic {
                let (epic_active,epic_done)=epic.poll(true);
                active.extend(epic_active);completed.extend(epic_done);
            }
            let active=Value::Array(active);
            let changed = { let mut saved = DOWNLOAD_SNAPSHOT.lock().unwrap_or_else(|e|e.into_inner()); let changed=saved.as_ref()!=Some(&active); if changed { *saved=Some(active.clone()); } changed };
            if changed { let _=downloads_app.emit("downloads:update",&active); }
            for file in completed{let _=downloads_app.emit("downloads:done",file);}
            let sleep_ms = if crate::is_low_power() { 3000 } else { 1000 };
            std::thread::sleep(std::time::Duration::from_millis(sleep_ms));
        }
    });
    let telem_state = state.clone();
    let _ = std::thread::Builder::new().name("woods-telemetry".into()).spawn(move||{
        let mut previous=snapshot();let mut slow=Instant::now();let mut desktop=Value::Null;
        loop{
            let low_power = crate::is_low_power();
            let code=layout();if previous["layout"].as_str()!=Some(&code){let _=app.emit("input:lang",&code);let _=app.emit("input:layout",&code);previous["layout"]=json!(code);}
            let on=caps();if previous["capsLock"].as_bool()!=Some(on){let _=app.emit("input:caps",on);previous["capsLock"]=json!(on);}
            let slow_interval = if low_power { Duration::from_secs(6) } else { Duration::from_secs(3) };
            if slow.elapsed()>=slow_interval{
                let current=json!(virtual_desktop());if current!=desktop{let _=app.emit("desktop:virtual",&current);desktop=current;}
                let power=json!(battery());if power!=previous["battery"]{let _=app.emit("power:update",&power);previous["battery"]=power;}
                let show_privacy = telem_state.settings.lock().map(|s| s["showPrivacy"].as_bool().unwrap_or(true)).unwrap_or(true);
                if show_privacy {
                    let active=privacy();
                    *PRIVACY_SNAPSHOT.lock().unwrap_or_else(|e| e.into_inner()) = Some(active.clone());
                    if active!=previous["privacy"]{let _=app.emit("privacy:update",&active);previous["privacy"]=active;}
                }
                slow=Instant::now();
            }
            let sleep_ms = if low_power { 1000 } else { 300 };
            std::thread::sleep(std::time::Duration::from_millis(sleep_ms));
        }
    });
}

#[cfg(test)]mod tests{
    use super::*;
    fn until(d:&mut Downloads,settings:&Value,mut predicate:impl FnMut(&(Vec<Value>,Vec<Value>))->bool)->(Vec<Value>,Vec<Value>){
        let start=Instant::now();loop{let result=d.poll(settings);if predicate(&result){return result;}assert!(start.elapsed()<Duration::from_secs(12),"Download observation timed out: {:?}",d.files);std::thread::sleep(Duration::from_millis(100));}
    }
    #[test]fn torrent_owner_filter_survives_setting_changes_rename_and_completion(){
        let mut writer=crate::file_owners::tests::Writer::new("qbittorrent.exe");let folder=writer.folder.join("downloads");
        let mut settings=json!({"downloadsDir":folder.to_string_lossy(),"downloadsTorrents":false});let mut d=Downloads::new();
        assert!(d.poll(&settings).0.is_empty());std::fs::write(writer.folder.join("grow"),b"more bytes").unwrap();
        let start=Instant::now();while !d.files.get(&writer.path()).is_some_and(|f|f.owner.torrent){
            let result=d.poll(&settings);assert!(result.0.is_empty());assert!(result.1.is_empty());assert!(start.elapsed()<Duration::from_secs(10),"Missing torrent owner: {:?}, processes: {:?}",d.files,running_processes());std::thread::sleep(Duration::from_millis(100));
        }
        settings["downloadsTorrents"]=json!(true);assert_eq!(d.poll(&settings).0.len(),1);
        settings["downloadsTorrents"]=json!(false);assert!(d.poll(&settings).0.is_empty());
        let ordinary=folder.join("browser.txt");std::fs::write(&ordinary,b"browser download").unwrap();
        let result=until(&mut d,&settings,|(_,done)|done.iter().any(|f|f["name"]=="browser.txt"));assert_eq!(result.1.len(),1);
        writer.close();let final_path=folder.join("Архив.zip");std::fs::rename(writer.path(),&final_path).unwrap();
        let start=Instant::now();while !d.files.get(&final_path).is_some_and(|f|f.done){
            let result=d.poll(&settings);assert!(result.1.is_empty(),"Hidden torrent must not notify on rename");assert!(start.elapsed()<Duration::from_secs(10));std::thread::sleep(Duration::from_millis(100));
        }
        assert!(d.files[&final_path].owner.torrent);settings["downloadsTorrents"]=json!(true);assert!(d.poll(&settings).1.is_empty());
    }
    #[test]fn opted_in_torrent_does_not_finish_while_writer_is_open(){
        let mut writer=crate::file_owners::tests::Writer::new("qbittorrent.exe");let folder=writer.folder.join("downloads");
        let settings=json!({"downloadsDir":folder.to_string_lossy(),"downloadsTorrents":true});let mut d=Downloads::new();d.poll(&settings);
        std::fs::write(writer.folder.join("grow"),b"incoming").unwrap();until(&mut d,&settings,|(active,_)|!active.is_empty());
        // A client may write its final filename directly, with no partial-file suffix.
        let final_path=folder.join("Архив.zip");std::fs::rename(writer.path(),&final_path).unwrap();
        let start=Instant::now();while start.elapsed()<Duration::from_secs(3){assert!(d.poll(&settings).1.is_empty());std::thread::sleep(Duration::from_millis(100));}
        assert!(d.files[&final_path].owner.torrent);writer.close();
        let result=until(&mut d,&settings,|(_,done)|done.iter().any(|f|f["name"]=="Архив.zip"));assert_eq!(result.1.len(),1);assert!(d.poll(&settings).1.is_empty());
    }
    #[test]fn browser_final_name_waits_for_close_without_any_torrent_process(){
        let mut writer=crate::file_owners::tests::Writer::new("chrome.exe");let folder=writer.folder.join("downloads");
        let settings=json!({"downloadsDir":folder.to_string_lossy(),"downloadsTorrents":false});let mut d=Downloads::new();
        d.poll_at_with_clients(&settings,Instant::now(),false);
        let final_path=folder.join("Архив.zip");std::fs::rename(writer.path(),&final_path).unwrap();
        let start=Instant::now();while start.elapsed()<Duration::from_secs(3){
            assert!(d.poll_at_with_clients(&settings,Instant::now(),false).1.is_empty(),"An open browser file cannot be ready");
            std::thread::sleep(Duration::from_millis(100));
        }
        assert_eq!(d.files[&final_path].owner.current,crate::file_owners::Ownership::Other);
        std::fs::write(writer.folder.join("grow"),b"incoming browser bytes").unwrap();
        let start=Instant::now();loop{
            let (active,done)=d.poll_at_with_clients(&settings,Instant::now(),false);assert!(done.is_empty());
            if active.iter().any(|file|file["name"]=="Архив.zip"){break;}
            assert!(start.elapsed()<Duration::from_secs(10),"Final-name browser progress is missing");std::thread::sleep(Duration::from_millis(100));
        }
        writer.close();let start=Instant::now();loop{
            let (_,done)=d.poll_at_with_clients(&settings,Instant::now(),false);
            if done.iter().any(|file|file["name"]=="Архив.zip"){assert_eq!(done.len(),1);break;}
            assert!(start.elapsed()<Duration::from_secs(10),"Closed browser file never completed");std::thread::sleep(Duration::from_millis(100));
        }
        assert!(d.poll_at_with_clients(&settings,Instant::now(),false).1.is_empty());
    }
    #[test]fn replacements_do_not_inherit_torrent_ownership(){
        let folder=std::env::temp_dir().join("woodscorp_obs/fixtures").join(format!("replacement-{}",crate::media::now_ms()));std::fs::create_dir_all(&folder).unwrap();
        let settings=json!({"downloadsDir":folder.to_string_lossy()});let path=folder.join("report.txt");std::fs::write(&path,b"long old payload").unwrap();let mut d=Downloads::new();d.poll_at_with_clients(&settings,Instant::now(),false);
        d.files.get_mut(&path).unwrap().owner.torrent=true;std::fs::write(&path,b"new").unwrap();
        d.poll_at_with_clients(&settings,Instant::now(),false);assert!(!d.files[&path].owner.torrent);
        assert_eq!(until(&mut d,&settings,|(_,done)|done.iter().any(|file|file["name"]=="report.txt")).1.len(),1);
        std::fs::remove_file(path).unwrap();std::fs::remove_dir(folder).unwrap();
    }
    #[test]fn old_partial_files_are_not_active_and_stalled_transfers_expire(){
        let folder=std::env::temp_dir().join("woodscorp_obs/fixtures").join(format!("partial-{}-{}",std::process::id(),crate::media::now_ms()));std::fs::create_dir_all(&folder).unwrap();
        let file=folder.join("archive.zip.crdownload");std::fs::write(&file,b"old").unwrap();let settings=json!({"downloadsDir":folder.to_string_lossy()});let mut d=Downloads::new();let now=Instant::now();
        assert!(d.poll_at_with_clients(&settings,now,false).0.is_empty());assert!(d.poll_at_with_clients(&settings,now+Duration::from_secs(1),false).0.is_empty());
        std::fs::write(&file,b"old plus incoming bytes").unwrap();d.poll_at_with_clients(&settings,now+Duration::from_secs(2),false);
        let active=until(&mut d,&settings,|(active,_)|!active.is_empty()).0;
        assert_eq!(active.len(),1);assert_eq!(active[0]["size"],json!(23));assert!(d.poll_at_with_clients(&settings,now+Duration::from_secs(18),false).0.is_empty());
        std::fs::remove_file(file).unwrap();std::fs::remove_dir(folder).unwrap();
    }
    #[test]fn unknown_or_absent_battery_is_not_fabricated(){assert!(power_payload(SYSTEM_POWER_STATUS{BatteryFlag:128,BatteryLifePercent:255,..Default::default()}).is_none());let status=power_payload(SYSTEM_POWER_STATUS{BatteryFlag:8,BatteryLifePercent:68,ACLineStatus:1,SystemStatusFlag:0,..Default::default()}).unwrap();assert_eq!(status["percent"],68);assert_eq!(status["plugged"],true);}
    #[test]fn download_name_masks_are_case_insensitive_and_unicode_safe(){assert!(glob("setup-*.exe","SETUP-1.EXE"));assert!(glob("*.txt","заметка.txt"));assert!(!glob("a?c","ac"));assert_eq!(partial_name("Архив.zip.crdownload"),Some("Архив.zip".into()));}
    #[test]fn existing_downloads_do_not_generate_old_notifications(){
        let folder=std::env::temp_dir().join("woodscorp_obs/fixtures").join(format!("woods-download-test-{}",crate::media::now_ms()));std::fs::create_dir_all(&folder).unwrap();std::fs::write(folder.join("old.txt"),b"old").unwrap();
        let settings=json!({"downloadsDir":folder.to_string_lossy()});let mut d=Downloads::new();assert!(d.poll_at_with_clients(&settings,Instant::now(),false).1.is_empty());
        std::fs::write(folder.join("new.txt"),b"new").unwrap();assert!(d.poll_at_with_clients(&settings,Instant::now(),false).1.is_empty());assert!(d.poll_at_with_clients(&settings,Instant::now(),false).1.is_empty());
        assert_eq!(until(&mut d,&settings,|(_,done)|done.iter().any(|file|file["name"]=="new.txt")).1.len(),1);assert!(d.poll_at_with_clients(&settings,Instant::now(),false).1.is_empty());
        for name in ["old.txt","new.txt"]{let _=std::fs::remove_file(folder.join(name));}let _=std::fs::remove_dir(folder);
    }
    #[test]fn consent_store_rejects_stale_old_versions_and_post_restart_entries(){
        let running=vec![RunningProcess{
            name:"discord.exe".into(),
            full_path:Some(r"c:\users\u\appdata\local\discord\app-1.0.9243\discord.exe".into()),
            started_filetime:Some(2_000_000_000),
        }];
        // Stale entry from older Discord version must not keep camera dot lit
        assert!(!consent_entry_active("C:#Users#u#AppData#Local#Discord#app-1.0.9229#Discord.exe",3_000_000_000,Some(0),&running));
        // Stale entry from BEFORE current process started must not trigger
        assert!(!consent_entry_active("C:#Users#u#AppData#Local#Discord#app-1.0.9243#Discord.exe",1_000_000_000,Some(0),&running));
        // Current running version with timestamp after process start is active
        assert!(consent_entry_active("C:#Users#u#AppData#Local#Discord#app-1.0.9243#Discord.exe",3_000_000_000,Some(0),&running));
        // Stopped entry is never active
        assert!(!consent_entry_active("C:#Users#u#AppData#Local#Discord#app-1.0.9243#Discord.exe",3_000_000_000,Some(4_000_000_000),&running));
    }
    #[test]fn yandex_save_as_and_temp_files_are_not_announced_done(){
        let settings=json!({});
        assert!(ignored("installer.temp",&settings));
        assert!(ignored("cache.TMP",&settings));
        assert_eq!(partial_name("Не подтверждено 284605.~"),Some("Не подтверждено 284605".into()));
    }
    #[test]fn browser_download_dir_parsers_and_firefox_part_resolution(){
        let ff=r#"user_pref("browser.download.dir", "D:\\My Downloads\\Web");"#;
        assert_eq!(parse_firefox_prefs_download_dir(ff),Some(PathBuf::from(r"D:\My Downloads\Web")));
        let ch=r#"{"download":{"default_directory":"E:\\ChromeDL"}}"#;
        assert_eq!(parse_chromium_prefs_download_dir(ch),Some(PathBuf::from(r"E:\ChromeDL")));
        let now=SystemTime::now();
        let siblings=vec![
            ("Movie.mkv".into(),0,Some(now),false),
            ("aBcDeFgH.mkv.part".into(),1024,Some(now),true),
        ];
        assert_eq!(resolve_firefox_part_name("aBcDeFgH.mkv.part",Some(now),&siblings),Some("Movie.mkv".into()));
    }
}
