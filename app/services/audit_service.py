import json
from app import db
from app.models.audit_log import AuditLog


def create_audit_log(
    action,
    username=None,
    user_id=None,
    ip_address=None,
    details=None,
    auto_commit=False
):
    """
    Sistemde gerçekleşen güvenlik olaylarını audit_logs tablosuna kaydeder.
    """

    if isinstance(details, (dict, list)):
        details_text = json.dumps(details, ensure_ascii=False)
    else:
        details_text = details

    log = AuditLog(
        user_id=user_id,
        username=username,
        action=action,
        details=details_text,
        ip_address=ip_address
    )

    db.session.add(log)

    if auto_commit:
        db.session.commit()

    return log