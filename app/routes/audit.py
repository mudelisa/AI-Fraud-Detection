from datetime import timezone
from zoneinfo import ZoneInfo

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from app.models.audit_log import AuditLog


audit_bp = Blueprint("audit", __name__)

TR_TZ = ZoneInfo("Europe/Istanbul")


def format_tr_time(dt):
    if not dt:
        return None

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)

    return dt.astimezone(TR_TZ).strftime("%Y-%m-%d %H:%M:%S")


@audit_bp.route("/audit-logs", methods=["GET"])
@jwt_required()
def get_audit_logs():
    limit = request.args.get("limit", 100, type=int)
    limit = min(limit, 200)

    logs = AuditLog.query.order_by(AuditLog.id.desc()).limit(limit).all()

    return jsonify([
        {
            "id": log.id,
            "user_id": log.user_id,
            "username": log.username,
            "action": log.action,
            "details": log.details,
            "ip_address": log.ip_address,
            "timestamp": format_tr_time(log.timestamp)
        }
        for log in logs
    ])