//! System tray menu, island visibility restore, and graceful background shutdown.

use crate::{
    appbar, dock, ensure_aux_window, geometry, mirror, phone, recorder, restart_island,
    snow_surface, speech, storage, watchdog, win, AppState, SETTINGS_VERSION,
};
use serde_json::json;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager};

pub(crate) fn restore_island_visible(app: &AppHandle, state: &Arc<AppState>, toggle: bool) {
    state.is_hidden.store(false, Ordering::Relaxed);
    state.is_tucked.store(false, Ordering::Relaxed);
    if let Some(window) = app.get_window("main") {
        let _ = window.show();
    }
    let _ = geometry::apply_island_geometry(app, state);
    snow_surface::refresh();
    appbar::refresh();
    if toggle {
        let _ = app.emit("island:toggle", json!({}));
    }
}

pub(crate) fn setup(app: &AppHandle, state: Arc<AppState>) {
    if win::WindowManager::passive_qa() {
        return;
    }
    use tauri::menu::{MenuBuilder, MenuItemBuilder};
    use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
    let lang = state.settings.lock().unwrap()["language"]
        .as_str()
        .unwrap_or("auto")
        .to_owned();
    let en = lang == "en";
    let t = move |ru: &'static str, english: &'static str| if en { english } else { ru };
    let Ok(open_item) =
        MenuItemBuilder::with_id("open", t("Открыть остров", "Open the island")).build(app)
    else {
        return;
    };
    let Ok(through_item) =
        MenuItemBuilder::with_id("through", t("Сквозной режим: вкл / выкл", "Through mode: on / off"))
            .build(app)
    else {
        return;
    };
    let Ok(settings_item) =
        MenuItemBuilder::with_id("settings", t("Настройки", "Settings")).build(app)
    else {
        return;
    };
    let Ok(updates_item) =
        MenuItemBuilder::with_id("updates", t("Проверить обновления", "Check for updates"))
            .build(app)
    else {
        return;
    };
    let Ok(restart_item) =
        MenuItemBuilder::with_id("restart", t("Перезапустить остров", "Restart the island"))
            .build(app)
    else {
        return;
    };
    let Ok(restore_ui_item) =
        MenuItemBuilder::with_id("restore-ui", t("Вернуть встроенный интерфейс", "Restore built-in interface")).build(app)
    else {
        return;
    };
    let Ok(quit_item) = MenuItemBuilder::with_id("quit", t("Выход", "Quit")).build(app) else {
        return;
    };
    let Ok(menu) = MenuBuilder::new(app)
        .item(&open_item)
        .item(&through_item)
        .item(&settings_item)
        .item(&updates_item)
        .item(&restore_ui_item)
        .separator()
        .item(&restart_item)
        .item(&quit_item)
        .build()
    else {
        return;
    };
    let mut builder = TrayIconBuilder::with_id("woods-tray")
        .tooltip("Woods Island")
        .menu(&menu)
        .show_menu_on_left_click(false);
    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }
    let click_state = state.clone();
    let hide_tray = state.settings.lock().unwrap()["hideTrayIcon"]
        .as_bool()
        .unwrap_or(false);
    let menu_state = state;
    if let Ok(tray) = builder
        .on_tray_icon_event(move |tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                restore_island_visible(tray.app_handle(), &click_state, true);
            }
        })
        .on_menu_event(move |app, event| match event.id().as_ref() {
            "open" => restore_island_visible(app, &menu_state, true),
            "through" => {
                let on = !menu_state.click_through.load(Ordering::Relaxed);
                win::WindowManager::set_click_through(on);
                menu_state.click_through.store(on, Ordering::Relaxed);
                let updated = {
                    let mut settings = menu_state.settings.lock().unwrap();
                    settings["through"] = json!(on);
                    let _ = storage::save_json_file("settings.json", &settings);
                    SETTINGS_VERSION.fetch_add(1, Ordering::Relaxed);
                    settings.clone()
                };
                let _ = app.emit("settings:changed", updated);
            }
            "settings" => {
                let app_handle = app.clone();
                let st = menu_state.clone();
                tauri::async_runtime::spawn(async move {
                    if let Ok(win) = tauri::async_runtime::spawn_blocking(move || {
                        ensure_aux_window(&app_handle, "settings")
                    })
                    .await
                    .unwrap_or_else(|e| Err(e.to_string()))
                    {
                        let _ = win.unminimize();
                        let _ = win.show();
                        let _ = win.set_focus();
                    }
                    let _ = st;
                });
            }
            "updates" => {
                *menu_state.settings_target.lock().unwrap() = Some("updates".into());
                let app_handle = app.clone();
                tauri::async_runtime::spawn(async move {
                    if let Ok(win) = tauri::async_runtime::spawn_blocking(move || {
                        ensure_aux_window(&app_handle, "settings")
                    })
                    .await
                    .unwrap_or_else(|e| Err(e.to_string()))
                    {
                        let _ = win.unminimize();
                        let _ = win.show();
                        let _ = win.set_focus();
                    }
                });
            }
            "restart" => {
                let _ = restart_island(app.clone());
            }
            "restore-ui" => {
                if crate::ui_patches::fallback(app) == Ok(true) {
                    let _ = app.emit("island:note", t("Встроенный интерфейс вернётся при перезапуске", "The built-in interface will return on restart"));
                }
            }
            "quit" => {
                let auto_install = menu_state.settings.lock().unwrap()["autoInstallUpdates"] == true;
                crate::updates::quit(app.clone(), auto_install);
            }
            _ => {}
        })
        .build(app)
    {
        if hide_tray {
            let _ = tray.set_visible(false);
        }
    }
}

pub(crate) fn finalize_background(app: &AppHandle) {
    watchdog::stop(app);
    mirror::shutdown();
    dock::shutdown();
    appbar::stop();
    snow_surface::stop();
    phone::shutdown();
    speech::cancel(app);
    match recorder::finalize_active() {
        Ok(Some(result)) => {
            let _ = app.emit("record:done", result);
        }
        Ok(None) => {}
        Err(error) => {
            let _ = app.emit("record:done", serde_json::Value::Null);
            let _ = app.emit("capture:error", error);
        }
    }
}
