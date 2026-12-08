use crate::update_signing::{read_bounded, version_parts, Envelope, DOCUMENT_LIMIT, VERSION};
use serde::{Deserialize, Serialize};
use std::{path::PathBuf, sync::OnceLock};

#[derive(Clone, Copy, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum NoticeLevel {
    Normal,
    Quiet,
    Required,
}

#[derive(Clone, Copy, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Service {
    ReleaseClips,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Reason {
    ru: String,
    en: String,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Requirement {
    minimum_version: String,
    deadline: i64,
    reason: Reason,
    service: Option<Service>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Document {
    kind: String,
    schema_version: u32,
    version: String,
    notice: NoticeLevel,
    requirement: Option<Requirement>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Policy {
    pub notice: NoticeLevel,
    pub requirement: Option<Requirement>,
}

impl Default for Policy {
    fn default() -> Self {
        Self {
            notice: NoticeLevel::Normal,
            requirement: None,
        }
    }
}

impl Document {
    fn policy(self, current: &str, offered: &str) -> Option<Policy> {
        let current = version_parts(current)?;
        let offer = version_parts(offered)?;
        if self.kind != "woods-island-update-policy"
            || self.schema_version != 1
            || self.version != offered
            || offer <= current
        {
            return None;
        }
        let requirement = match self.requirement {
            Some(rule) if self.notice == NoticeLevel::Required => {
                let valid_reason = |value: &str| {
                    !value.trim().is_empty()
                        && value.chars().count() <= 300
                        && !value.chars().any(char::is_control)
                };
                let minimum = version_parts(&rule.minimum_version)?;
                if minimum > offer
                    || !(1_600_000_000..=4_102_444_800).contains(&rule.deadline)
                    || !valid_reason(&rule.reason.ru)
                    || !valid_reason(&rule.reason.en)
                {
                    return None;
                }
                (current < minimum).then_some(rule)
            }
            None if self.notice != NoticeLevel::Required => None,
            _ => return None,
        };
        let notice = if self.notice == NoticeLevel::Required && requirement.is_none() {
            NoticeLevel::Normal
        } else {
            self.notice
        };
        Some(Policy {
            notice,
            requirement,
        })
    }
}

impl Policy {
    pub fn show_card(&self) -> bool {
        self.notice != NoticeLevel::Quiet
    }

    fn blocks(&self, service: Service, now: i64) -> bool {
        self.requirement
            .as_ref()
            .is_some_and(|rule| rule.service == Some(service) && now >= rule.deadline)
    }
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct SavedPolicy {
    version: String,
    envelope: Envelope,
}

fn path() -> PathBuf {
    crate::storage::get_storage_dir()
        .join("updates")
        .join("policy.json")
}

fn latest() -> &'static std::sync::Mutex<Option<(String, Policy)>> {
    static POLICY: OnceLock<std::sync::Mutex<Option<(String, Policy)>>> = OnceLock::new();
    POLICY.get_or_init(|| {
        let saved = read_bounded(&path(), DOCUMENT_LIMIT * 2)
            .ok()
            .and_then(|bytes| serde_json::from_slice::<SavedPolicy>(&bytes).ok());
        let verified = saved.and_then(|saved| {
            let policy = verified(&saved.envelope, &saved.version)?;
            Some((saved.version, policy))
        });
        std::sync::Mutex::new(verified)
    })
}

fn verified(envelope: &Envelope, version: &str) -> Option<Policy> {
    envelope.verify::<Document>()?.policy(VERSION, version)
}

pub fn verify_release_policy(raw: &serde_json::Value, version: &str) -> bool {
    serde_json::from_value::<Envelope>(raw.clone())
        .ok()
        .and_then(|envelope| envelope.verify::<Document>())
        .and_then(|document| document.policy("0.0.0", version))
        .is_some()
}

pub fn current() -> Option<(String, Policy)> {
    latest()
        .lock()
        .unwrap_or_else(|error| error.into_inner())
        .clone()
}

pub fn remember(version: &str, field: Option<&serde_json::Value>) -> Policy {
    let saved = field
        .and_then(|field| serde_json::from_value::<Envelope>(field.clone()).ok())
        .and_then(|envelope| {
            let policy = verified(&envelope, version)?;
            Some((
                SavedPolicy {
                    version: version.into(),
                    envelope,
                },
                policy,
            ))
        });
    let mut latest = latest().lock().unwrap_or_else(|error| error.into_inner());
    if let Some((saved, policy)) = saved {
        if let Ok(bytes) = serde_json::to_vec(&saved) {
            let _ = crate::storage::atomic_write(&path(), &bytes);
        }
        *latest = Some((version.into(), policy.clone()));
        return policy;
    }
    if let Some((_, policy)) = latest.as_ref().filter(|(offered, _)| offered == version) {
        return policy.clone();
    }
    clear(&mut latest);
    Policy::default()
}

pub fn reset() {
    clear(&mut latest().lock().unwrap_or_else(|error| error.into_inner()));
}

fn clear(latest: &mut Option<(String, Policy)>) {
    if latest.take().is_some() {
        let _ = crate::storage::atomic_write(&path(), b"null");
    }
}

pub fn requires_update(service: Service) -> bool {
    current().is_some_and(|(_, policy)| policy.blocks(service, chrono::Utc::now().timestamp()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn required() -> Document {
        serde_json::from_value(serde_json::json!({
            "kind": "woods-island-update-policy", "schemaVersion": 1, "version": "1.4.8",
            "notice": "required", "requirement": {
                "minimumVersion": "1.4.8", "deadline": 2_000_000_000,
                "reason": {"ru": "Новый протокол", "en": "New protocol"}, "service": "releaseClips"
            }
        }))
        .unwrap()
    }

    #[test]
    fn required_applies_to_the_named_service_at_the_deadline() {
        let policy = required().policy("1.4.7", "1.4.8").unwrap();
        assert!(policy.show_card());
        assert!(!policy.blocks(Service::ReleaseClips, 1_999_999_999));
        assert!(policy.blocks(Service::ReleaseClips, 2_000_000_000));
        let mut advisory = required();
        advisory.requirement.as_mut().unwrap().service = None;
        assert!(!advisory
            .policy("1.4.7", "1.4.8")
            .unwrap()
            .blocks(Service::ReleaseClips, 2_000_000_000));
        assert!(required().policy("1.4.7", "1.4.9").is_none());
        assert!(required().policy("1.4.8", "1.4.8").is_none());
    }

    #[test]
    fn quiet_omits_the_card_and_requires_no_enforcement_rule() {
        let mut doc = required();
        doc.notice = NoticeLevel::Quiet;
        assert!(doc.policy("1.4.7", "1.4.8").is_none());
        let mut doc = required();
        doc.notice = NoticeLevel::Quiet;
        doc.requirement = None;
        let policy = doc.policy("1.4.7", "1.4.8").unwrap();
        assert!(!policy.show_card());
    }
}
