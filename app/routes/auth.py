from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token
from app.models.user import User
from app import db
from app.services.audit_service import create_audit_log

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')

    if not username or not password:
        return jsonify({"error": "Missing username or password"}), 400

    user = User.query.filter_by(username=username).first()

    if user and user.check_password(password):
        access_token = create_access_token(identity=str(user.id))

        create_audit_log(
            action="LOGIN_SUCCESS",
            user_id=user.id,
            username=user.username,
            ip_address=request.remote_addr,
            details={"message": "User logged in successfully"},
            auto_commit=True
        )

        return jsonify({
            "message": "Login successful",
            "token": access_token,
            "username": user.username
        }), 200

    create_audit_log(
    action="LOGIN_FAILED",
    username=username,
    ip_address=request.remote_addr,
    details={"reason": "Invalid credentials"},
    auto_commit=True
    )
    return jsonify({"error": "Invalid credentials"}), 401