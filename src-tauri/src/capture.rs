pub mod qr;

use base64::Engine;
use serde_json::{json, Value};
use std::{path::{Path, PathBuf}, sync::{atomic::{AtomicBool, Ordering}, Arc, Mutex}};
use windows::Win32::{Foundation::{HWND, RECT}, Graphics::Gdi::*};

static EDITOR_PATH: Mutex<Option<PathBuf>> = Mutex::new(None);
static FRAME: Mutex<Option<Arc<image::RgbaImage>>> = Mutex::new(None);
static CAPTURING: AtomicBool = AtomicBool::new(false);

pub fn is_capturing() -> bool { CAPTURING.load(Ordering::Relaxed) }

pub struct MainHidden { window:Option<tauri::Window>, restore:bool }
impl MainHidden { pub fn keep_hidden(&mut self){self.restore=false;} }
impl Drop for MainHidden {fn drop(&mut self){if self.restore{clear_frame();if let Some(window)=&self.window{let _=window.show();}}}}
pub fn hide_main(app:&tauri::AppHandle)->MainHidden{
    use tauri::Manager;
    CAPTURING.store(true, Ordering::Relaxed);
    let window=app.get_window("main");if let Some(window)=&window{let _=window.hide();}
    MainHidden{window,restore:true}
}
pub fn set_frame(image: image::RgbaImage) -> Arc<image::RgbaImage> {
    let shared = Arc::new(image);
    *FRAME.lock().unwrap() = Some(shared.clone());
    shared
}
pub fn clear_frame(){*FRAME.lock().unwrap()=None;CAPTURING.store(false, Ordering::Relaxed);}
pub fn selected_image(rect:RECT)->Result<image::RgbaImage,String>{
    let frame = FRAME.lock().unwrap().clone();
    if let Some(frame) = frame {
        let screen=screen_rect();let x=(rect.left-screen.left).max(0) as u32;let y=(rect.top-screen.top).max(0) as u32;
        let w=(rect.right-rect.left).max(1) as u32;let h=(rect.bottom-rect.top).max(1) as u32;
        if x+w<=frame.width()&&y+h<=frame.height(){return Ok(image::imageops::crop_imm(frame.as_ref(),x,y,w,h).to_image());}
    }
    screenshot(rect)
}

pub fn screen_rect() -> RECT {
    use windows::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN};
    unsafe {
        let x=GetSystemMetrics(SM_XVIRTUALSCREEN); let y=GetSystemMetrics(SM_YVIRTUALSCREEN);
        RECT{left:x,top:y,right:x+GetSystemMetrics(SM_CXVIRTUALSCREEN),bottom:y+GetSystemMetrics(SM_CYVIRTUALSCREEN)}
    }
}

pub fn region(x: f64, y: f64, w: f64, h: f64) -> Result<RECT, String> {
    if ![x,y,w,h].iter().all(|v| v.is_finite()) { return Err("Invalid capture coordinates".into()); }
    let screen=screen_rect(); let sw=screen.right-screen.left; let sh=screen.bottom-screen.top;
    let (x,y,w,h) = if w <= 0.0 || h <= 0.0 { (0.0,0.0,1.0,1.0) } else { (x.clamp(0.0,1.0), y.clamp(0.0,1.0), w.clamp(0.0,(1.0-x).max(0.0)), h.clamp(0.0,(1.0-y).max(0.0))) };
    let left=screen.left+(x*sw as f64).round() as i32; let top=screen.top+(y*sh as f64).round() as i32;
    let width=(w*sw as f64).round().max(1.0) as i32; let height=(h*sh as f64).round().max(1.0) as i32;
    Ok(RECT {left,top,right:left+width,bottom:top+height})
}

pub fn screenshot(rect: RECT) -> Result<image::RgbaImage,String> {
    let width=rect.right-rect.left; let height=rect.bottom-rect.top;
    if width<=0 || height<=0 || (width as i64)*(height as i64)>100_000_000 { return Err("Invalid screenshot dimensions".into()); }
    unsafe {
        let screen=GetDC(HWND::default());
        if screen.is_invalid(){return Err("Cannot access screen DC".into());}
        let dc=CreateCompatibleDC(screen); let bitmap=CreateCompatibleBitmap(screen,width,height);
        if dc.is_invalid() || bitmap.is_invalid() { ReleaseDC(HWND::default(),screen); return Err("Cannot allocate capture bitmap".into()); }
        let old=SelectObject(dc,bitmap);
        let result=(||{
            if BitBlt(dc,0,0,width,height,screen,rect.left,rect.top,SRCCOPY|CAPTUREBLT).is_err() {
                BitBlt(dc,0,0,width,height,screen,rect.left,rect.top,SRCCOPY).map_err(|e|e.to_string())?;
            }
            // GetDIBits requires the bitmap to be deselected from the DC.
            SelectObject(dc,old);
            let mut info=BITMAPINFO::default();
            info.bmiHeader=BITMAPINFOHEADER{biSize:std::mem::size_of::<BITMAPINFOHEADER>() as u32,biWidth:width,biHeight:-height,biPlanes:1,biBitCount:32,biCompression:BI_RGB.0,..Default::default()};
            let mut pixels=vec![0u8;(width*height*4) as usize];
            if GetDIBits(dc,bitmap,0,height as u32,Some(pixels.as_mut_ptr() as _),&mut info,DIB_RGB_COLORS)==0 {return Err("Cannot read captured pixels".into());}
            for p in pixels.chunks_exact_mut(4){p.swap(0,2);p[3]=255;}
            image::RgbaImage::from_raw(width as u32,height as u32,pixels).ok_or("Invalid capture buffer".into())
        })();
        SelectObject(dc,old); let _=DeleteObject(bitmap); let _=DeleteDC(dc); ReleaseDC(HWND::default(),screen);
        result
    }
}

pub fn data_url(image: &image::RgbaImage) -> Result<String,String> {
    let mut out=std::io::Cursor::new(Vec::new());
    image::write_buffer_with_format(
        &mut out,
        image.as_raw(),
        image.width(),
        image.height(),
        image::ExtendedColorType::Rgba8,
        image::ImageFormat::Png,
    ).map_err(|e|e.to_string())?;
    Ok(format!("data:image/png;base64,{}",base64::engine::general_purpose::STANDARD.encode(out.into_inner())))
}

pub fn output_dir(settings: &Value, kind: &str) -> Result<PathBuf,String> {
    let key=if kind=="recording"{"recordingDir"}else{"screenshotDir"};
    let path=settings[key].as_str().filter(|s|!s.trim().is_empty()).map(PathBuf::from).unwrap_or_else(||crate::storage::get_storage_dir().join(if kind=="recording"{"Recordings"}else{"Screenshots"}));
    std::fs::create_dir_all(&path).map_err(|e|e.to_string())?; Ok(path)
}

pub fn save(image: &image::RgbaImage, settings: &Value) -> Result<Value,String> {
    let path=output_dir(settings,"screenshot")?.join(format!("woods-{}.png",crate::media::now_ms()));
    image.save(&path).map_err(|e|e.to_string())?;
    let thumb=image::imageops::thumbnail(image,480,270);
    Ok(json!({"kind":"screenshot","path":path.to_string_lossy(),"thumb":data_url(&thumb)?,"width":image.width(),"height":image.height()}))
}

const RECENT_FILES: [(&str, &[&str], &str); 2] = [
    ("screenshot", &["png", "jpg", "jpeg", "webp"], "image"),
    ("recording", &["mp4", "gif", "webm", "mkv"], "video"),
];

fn capture_extension(path: &Path) -> String {
    path.extension().and_then(|extension| extension.to_str()).unwrap_or_default().to_ascii_lowercase()
}

pub fn copy_recent(settings: &Value, path: &Path) -> Result<(), String> {
    let resolved = path.canonicalize().map_err(|error| error.to_string())?;
    let extension = capture_extension(&resolved);
    let kind = RECENT_FILES.iter().find(|(directory, extensions, _)| {
        extensions.contains(&extension.as_str()) && output_dir(settings, directory)
            .and_then(|root| root.canonicalize().map_err(|error| error.to_string()))
            .ok().as_deref() == resolved.parent()
    }).map(|(_, _, kind)| *kind).ok_or("File is outside the capture folders")?;
    if kind == "video" {
        return crate::clipboard::set_files(&[path.to_string_lossy().into_owned()]);
    }
    let mut reader = image::ImageReader::open(&resolved).map_err(|error| error.to_string())?;
    let mut limits = image::Limits::default();
    limits.max_image_width = Some(16384);
    limits.max_image_height = Some(16384);
    limits.max_alloc = Some(160 * 1024 * 1024);
    reader.limits(limits);
    let pixels = reader.decode().map_err(|error| error.to_string())?.into_rgba8();
    crate::clipboard::set_png(&data_url(&pixels)?)
}

pub fn recent(settings: &Value, limit: usize) -> Vec<Value> {
    let limit = limit.clamp(1, 24);
    let mut entries: Vec<(u64, PathBuf, &'static str, u64)> = Vec::new();
    for (dir_kind, exts, kind_label) in RECENT_FILES {
        let Ok(dir) = output_dir(settings, dir_kind) else { continue; };
        let Ok(read) = std::fs::read_dir(&dir) else { continue; };
        for entry in read.flatten() {
            let path = entry.path();
            if !path.is_file() { continue; }
            let ext = capture_extension(&path);
            if !exts.contains(&ext.as_str()) { continue; }
            let Ok(meta) = entry.metadata() else { continue; };
            let mtime = meta.modified().ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0);
            entries.push((mtime, path, kind_label, meta.len()));
        }
    }
    entries.sort_by(|a, b| b.0.cmp(&a.0));
    entries.truncate(limit);
    entries.into_iter().map(|(mtime, path, kind, size)| {
        let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
        let thumb = if kind == "image" && size <= 20 * 1024 * 1024 {
            image::open(&path).ok().and_then(|img| {
                let small = img.thumbnail(352, 220).into_rgba8();
                data_url(&small).ok()
            })
        } else {
            None
        };
        json!({
            "path": path.to_string_lossy(),
            "name": name,
            "kind": kind,
            "size": size,
            "modifiedAt": mtime,
            "thumb": thumb,
        })
    }).collect()
}

pub fn friendly_error(raw: &str) -> String {
    let lower = raw.to_ascii_lowercase();
    let mapped = if lower.contains("0x80010106") || lower.contains("rpc_e_changed_mode") || lower.contains("thread mode conflict") {
        Some("Внутренний конфликт потоков Windows (повтори действие)")
    } else if lower.contains("0x80070005") || lower.contains("e_accessdenied") || lower.contains("access is denied") {
        Some("Нет доступа Windows к ресурсу")
    } else if lower.contains("0x80070002") || lower.contains("cannot find the file") {
        Some("Файл не найден")
    } else if lower.contains("language packs") || lower.contains("ocr") && lower.contains("not installed") {
        Some("В Windows не установлены языковые пакеты распознавания текста (OCR)")
    } else {
        None
    };
    if let Some(msg) = mapped {
        crate::app_log(&format!("capture friendly_error mapped from: {raw}"));
        msg.to_owned()
    } else {
        raw.to_owned()
    }
}

struct TempOcrFile(PathBuf);
impl Drop for TempOcrFile {
    fn drop(&mut self) { let _ = std::fs::remove_file(&self.0); }
}

pub fn ocr_available_languages() -> Result<Vec<Value>, String> {
    use windows::Media::Ocr::OcrEngine;
    let _apartment = crate::audio::WinRtApartment::new()?;
    let languages = OcrEngine::AvailableRecognizerLanguages()
        .map_err(|_| "Windows OCR language packs are not installed".to_owned())?;
    let count = languages.Size().unwrap_or(0);
    let mut out = Vec::with_capacity(count as usize);
    for i in 0..count {
        if let Ok(lang) = languages.GetAt(i) {
            let tag = lang.LanguageTag().map(|s| s.to_string()).unwrap_or_default();
            let display_name = lang.DisplayName().map(|s| s.to_string()).unwrap_or_else(|_| tag.clone());
            if !tag.is_empty() {
                out.push(json!({ "tag": tag, "displayName": display_name }));
            }
        }
    }
    Ok(out)
}

fn is_cyrillic_lang(tag: &str) -> bool {
    let lower = tag.to_ascii_lowercase();
    ["ru", "uk", "be", "bg", "sr", "kk", "mk"]
        .iter()
        .any(|prefix| lower == *prefix || lower.starts_with(&format!("{prefix}-")))
}

fn is_cyrillic_char(ch: char) -> bool {
    ('\u{0400}'..='\u{04FF}').contains(&ch)
}

fn score_ocr_candidate(text: &str, lang_tag: &str) -> i32 {
    let mut score = 0i32;
    let mut cyrillic_chars = 0i32;
    let mut latin_chars = 0i32;

    for raw_token in text.split(|c: char| c.is_whitespace() || matches!(c, '(' | ')' | '[' | ']' | '{' | '}' | ',' | ';' | ':' | '"' | '\'' | '«' | '»' | '!' | '?' | '/' | '\\')) {
        if raw_token.is_empty() {
            continue;
        }
        let mut cyr = 0i32;
        let mut lat = 0i32;
        let mut digits = 0i32;
        let mut weird_punct = 0i32;
        let mut case_flips = 0i32;
        let mut lower_to_upper = 0i32;
        let mut prev_case: Option<bool> = None; // Some(true) = upper, Some(false) = lower

        for ch in raw_token.chars() {
            if is_cyrillic_char(ch) {
                cyr += 1;
                cyrillic_chars += 1;
            } else if ch.is_ascii_alphabetic() {
                lat += 1;
                latin_chars += 1;
            } else if ch.is_ascii_digit() {
                digits += 1;
            } else if matches!(ch, '•' | '·' | '|' | '`' | '~' | '¬' | '¦') {
                weird_punct += 1;
            }
            if ch.is_alphabetic() {
                let is_upper = ch.is_uppercase();
                if let Some(prev) = prev_case {
                    if prev != is_upper {
                        case_flips += 1;
                        if !prev && is_upper {
                            lower_to_upper += 1;
                        }
                    }
                }
                prev_case = Some(is_upper);
            }
        }

        score -= weird_punct * 14;

        if cyr >= 2 && lat == 0 && digits == 0 {
            score += 10 + cyr.min(8);
        } else if cyr >= 1 && lat == 0 && digits == 0 {
            score += 4;
        } else if lat >= 2 && cyr == 0 {
            // Classic "Cyrillic read by Latin OCR" signals:
            //   - mixed-case flips like `KOMHar`, `BblnycK`, `MBUqeHKO`, `KOKOWKa`
            //   - digits `0/1/3/6` inside mixed-case words like `H0Bor0AHMi`, `IYAK0B`
            if lower_to_upper > 0 && (case_flips >= 2 || digits > 0) {
                score -= 16 + case_flips * 4 + digits * 6;
            } else if case_flips >= 2 && raw_token.chars().next().is_some_and(|c| c.is_uppercase()) && digits > 0 {
                score -= 18;
            } else if lower_to_upper >= 2 {
                score -= 12;
            } else if digits == 0 && case_flips <= 1 {
                score += 6;
            } else if digits == 1 && case_flips <= 1 {
                // Legitimate handle/tag like `madk1d` or `v2`
                score += 2;
            } else {
                score -= 8;
            }
        } else if cyr > 0 && lat > 0 {
            // Mixed Cyrillic + Latin inside one word is usually OCR noise
            score -= 12;
        }
    }

    if is_cyrillic_lang(lang_tag) {
        if cyrillic_chars >= 2 {
            score += 12;
        } else if cyrillic_chars == 0 && latin_chars > 0 {
            // Pure Latin output: slight preference for Latin/English engine
            score -= 3;
        }
    } else if cyrillic_chars == 0 && latin_chars > 0 {
        score += 3;
    }

    score
}

fn find_ocr_language(
    languages: &windows::Foundation::Collections::IVectorView<windows::Globalization::Language>,
    preferred: &str,
) -> Option<windows::Globalization::Language> {
    let want = preferred.trim().to_ascii_lowercase();
    let count = languages.Size().unwrap_or(0);
    let mut prefix_match = None;
    for i in 0..count {
        if let Ok(lang) = languages.GetAt(i) {
            let tag = lang.LanguageTag().map(|s| s.to_string().to_ascii_lowercase()).unwrap_or_default();
            if tag == want {
                return Some(lang);
            }
            if prefix_match.is_none() && (tag.starts_with(&format!("{want}-")) || want.starts_with(&format!("{tag}-"))) {
                prefix_match = Some(lang);
            }
        }
    }
    prefix_match
}

fn candidate_ocr_engines(preferred_lang: Option<&str>) -> Result<Vec<(String, windows::Media::Ocr::OcrEngine)>, String> {
    use windows::Media::Ocr::OcrEngine;
    let languages = OcrEngine::AvailableRecognizerLanguages()
        .map_err(|_| "Windows OCR language packs are not installed".to_owned())?;
    let count = languages.Size().unwrap_or(0);
    if count == 0 {
        if let Ok(engine) = OcrEngine::TryCreateFromUserProfileLanguages() {
            let tag = engine.RecognizerLanguage().and_then(|l| l.LanguageTag()).map(|s| s.to_string()).unwrap_or_default();
            return Ok(vec![(tag, engine)]);
        }
        return Err("Windows OCR language packs are not installed".into());
    }

    if let Some(pref) = preferred_lang.map(str::trim).filter(|s| !s.is_empty() && !s.eq_ignore_ascii_case("auto")) {
        if let Some(lang) = find_ocr_language(&languages, pref) {
            if let Ok(engine) = OcrEngine::TryCreateFromLanguage(&lang) {
                let tag = lang.LanguageTag().map(|s| s.to_string()).unwrap_or_else(|_| pref.to_owned());
                return Ok(vec![(tag, engine)]);
            }
        }
    }

    fn push_unique_engine(out: &mut Vec<(String, windows::Media::Ocr::OcrEngine)>, engine: windows::Media::Ocr::OcrEngine) {
        if out.len() >= 3 {
            return;
        }
        let tag = engine
            .RecognizerLanguage()
            .and_then(|l| l.LanguageTag())
            .map(|s| s.to_string())
            .unwrap_or_default();
        if tag.is_empty() || out.iter().any(|(existing, _)| existing.eq_ignore_ascii_case(&tag)) {
            return;
        }
        out.push((tag, engine));
    }

    let mut out: Vec<(String, OcrEngine)> = Vec::new();
    if let Ok(user_engine) = OcrEngine::TryCreateFromUserProfileLanguages() {
        push_unique_engine(&mut out, user_engine);
    }
    for wanted in ["ru", "uk", "en"] {
        if let Some(lang) = find_ocr_language(&languages, wanted) {
            if let Ok(engine) = OcrEngine::TryCreateFromLanguage(&lang) {
                push_unique_engine(&mut out, engine);
            }
        }
    }
    if out.is_empty() {
        if let Ok(lang) = languages.GetAt(0) {
            if let Ok(engine) = OcrEngine::TryCreateFromLanguage(&lang) {
                push_unique_engine(&mut out, engine);
            }
        }
    }
    if out.is_empty() {
        Err("Windows OCR language packs are not installed".into())
    } else {
        Ok(out)
    }
}

fn preprocess_for_ocr(image: &image::RgbaImage) -> image::RgbaImage {
    let w = image.width().max(1);
    let h = image.height().max(1);
    // Estimate average border color so padding blends smoothly with the crop background.
    let mut sum = [0u64; 3];
    let mut samples = 0u64;
    for x in 0..w {
        for y in [0, h - 1] {
            let p = image.get_pixel(x, y);
            sum[0] += u64::from(p[0]);
            sum[1] += u64::from(p[1]);
            sum[2] += u64::from(p[2]);
            samples += 1;
        }
    }
    for y in 0..h {
        for x in [0, w - 1] {
            let p = image.get_pixel(x, y);
            sum[0] += u64::from(p[0]);
            sum[1] += u64::from(p[1]);
            sum[2] += u64::from(p[2]);
            samples += 1;
        }
    }
    let bg = if samples > 0 {
        image::Rgba([
            (sum[0] / samples) as u8,
            (sum[1] / samples) as u8,
            (sum[2] / samples) as u8,
            255,
        ])
    } else {
        image::Rgba([0, 0, 0, 255])
    };

    let pad = 16u32;
    let mut padded = image::RgbaImage::from_pixel(w + pad * 2, h + pad * 2, bg);
    image::imageops::overlay(&mut padded, image, i64::from(pad), i64::from(pad));

    if h < 96 || w < 280 {
        let scale = if h < 40 { 3 } else { 2 };
        let nw = padded.width().saturating_mul(scale).clamp(1, 4096);
        let nh = padded.height().saturating_mul(scale).clamp(1, 4096);
        image::imageops::resize(&padded, nw, nh, image::imageops::FilterType::CatmullRom)
    } else {
        padded
    }
}

pub fn ocr_image(image: &image::RgbaImage, preferred_lang: Option<&str>) -> Result<String, String> {
    static OCR_SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let processed = preprocess_for_ocr(image);
    let dir = std::env::temp_dir().join("woodscorp_obs/ocr");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let seq = OCR_SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let temp = TempOcrFile(dir.join(format!("ocr-{}-{}-{seq}.png", std::process::id(), crate::media::now_ms())));
    processed.save(&temp.0).map_err(|e| e.to_string())?;
    let text = ocr_with_lang(&temp.0, preferred_lang)?;
    let trimmed = text.trim().to_owned();
    if trimmed.is_empty() {
        return Err("Текст на выделенной области не найден".into());
    }
    Ok(trimmed)
}

pub fn ocr(path: &Path) -> Result<String, String> {
    ocr_with_lang(path, None)
}

pub fn ocr_with_lang(path: &Path, preferred_lang: Option<&str>) -> Result<String, String> {
    use windows::{Storage::StorageFile, Graphics::Imaging::BitmapDecoder, core::HSTRING};
    let _apartment = crate::audio::WinRtApartment::new()?;
    let absolute = path.canonicalize().map_err(|e| e.to_string())?;
    let file = StorageFile::GetFileFromPathAsync(&HSTRING::from(absolute.to_string_lossy().trim_start_matches("\\\\?\\")))
        .map_err(|e| e.to_string())?.get().map_err(|e| e.to_string())?;
    let stream = file.OpenReadAsync().map_err(|e| e.to_string())?.get().map_err(|e| e.to_string())?;
    let decoder = BitmapDecoder::CreateAsync(&stream).map_err(|e| e.to_string())?.get().map_err(|e| e.to_string())?;
    let bitmap = decoder.GetSoftwareBitmapAsync().map_err(|e| e.to_string())?.get().map_err(|e| e.to_string())?;
    let engines = candidate_ocr_engines(preferred_lang)?;
    let mut best: Option<(i32, String)> = None;
    let mut last_err = None;
    for (tag, engine) in engines {
        match engine.RecognizeAsync(&bitmap).and_then(|op| op.get()).and_then(|res| res.Text()) {
            Ok(hstr) => {
                let candidate = hstr.to_string();
                let trimmed = candidate.trim();
                if trimmed.is_empty() {
                    continue;
                }
                let score = score_ocr_candidate(trimmed, &tag);
                if best.as_ref().is_none_or(|(best_score, _)| score > *best_score) {
                    best = Some((score, candidate));
                }
            }
            Err(e) => last_err = Some(e.to_string()),
        }
    }
    if let Some((_, text)) = best {
        Ok(text)
    } else if let Some(err) = last_err {
        Err(err)
    } else {
        Ok(String::new())
    }
}

pub fn parse_wifi_qr(text: &str) -> Option<Value> {
    let trimmed = text.trim();
    let rest = trimmed.strip_prefix("WIFI:").or_else(|| trimmed.strip_prefix("wifi:"))?;
    let mut ssid = None;
    let mut password = String::new();
    let mut security = String::new();
    let mut cur = String::new();
    let mut chars = rest.chars();
    let mut parts = Vec::new();
    while let Some(ch) = chars.next() {
        if ch == '\\' {
            if let Some(next) = chars.next() { cur.push(next); }
        } else if ch == ';' {
            parts.push(std::mem::take(&mut cur));
        } else {
            cur.push(ch);
        }
    }
    if !cur.is_empty() { parts.push(cur); }
    for part in parts {
        if let Some((k, v)) = part.split_once(':') {
            match k.to_ascii_uppercase().as_str() {
                "S" if !v.is_empty() => ssid = Some(v.to_owned()),
                "P" => password = v.to_owned(),
                "T" => security = v.to_owned(),
                _ => {}
            }
        }
    }
    Some(json!({ "ssid": ssid?, "password": password, "security": security }))
}

pub fn qr(image: &image::RgbaImage) -> Result<String,String> {
    qr::decode(image)
}

pub fn editor_open(path: &Path) -> Result<(),String>{
    image::open(path).map_err(|e|e.to_string())?;
    *EDITOR_PATH.lock().unwrap()=Some(path.to_owned()); Ok(())
}
pub fn editor_image() -> Result<String,String>{
    let path=EDITOR_PATH.lock().unwrap().clone().ok_or("No image selected")?;
    let image=image::open(path).map_err(|e|e.to_string())?.into_rgba8(); data_url(&image)
}
pub fn editor_save(url:&str,copy:bool) -> Result<(),String>{
    let (_,encoded)=url.split_once(',').ok_or("Invalid image data URL")?;
    let data=base64::engine::general_purpose::STANDARD.decode(encoded).map_err(|e|e.to_string())?;
    image::load_from_memory(&data).map_err(|e|e.to_string())?;
    if copy { return crate::clipboard::set_png(url); }
    let path=EDITOR_PATH.lock().unwrap().clone().ok_or("No image selected")?;
    crate::storage::atomic_write(&path,&data)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn region_rejects_nonfinite_and_clamps(){assert!(region(f64::NAN,0.,1.,1.).is_err());let r=region(0.,0.,1.,1.).unwrap();assert!(r.right>r.left && r.bottom>r.top);}
    #[test] fn png_data_url_roundtrip(){let image=image::RgbaImage::from_pixel(2,3,image::Rgba([200,10,30,255]));let url=data_url(&image).unwrap();let bytes=base64::engine::general_purpose::STANDARD.decode(url.split_once(',').unwrap().1).unwrap();let decoded=image::load_from_memory(&bytes).unwrap().into_rgba8();assert_eq!(decoded,image);}
    #[test] fn ocr_scorer_prefers_cyrillic_over_latin_gibberish() {
        let ru = score_ocr_candidate("6 Комнат ! новогодний выпуск ! (madk1d, гудков, Иванченко, SQWOZBAB, кореш, Кокошка)", "ru");
        let en = score_ocr_candidate("6 KOMHar ! H0Bor0AHHi BblnycK ! (madkld, IYAK0B, MBUqeHKO, SQWOZBAB, Kopew, KOKOWKa)", "en-US");
        assert!(ru > en, "expected ru score ({ru}) > en gibberish score ({en})");
    }
    #[test] fn ocr_scorer_keeps_clean_english() {
        let ru = score_ocr_candidate("Hello world from Woods Island v1.4.7", "ru");
        let en = score_ocr_candidate("Hello world from Woods Island v1.4.7", "en-US");
        assert!(en > ru, "expected en score ({en}) > ru score ({ru}) on pure English");
    }
}
