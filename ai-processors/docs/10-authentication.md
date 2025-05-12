# Authentication

**Version**: 1.0.0

## Overview

This document describes the authentication mechanisms used within the AI Processors system. Authentication ensures that only authorized users and services can access the system's resources. The system uses a combination of JWT-based authentication for users and API keys for service-to-service communication.

## Key Principles

1. **Secure by Default**: All endpoints require authentication by default
2. **Defense in Depth**: Implement multiple layers of authentication and authorization
3. **Principle of Least Privilege**: Grant the minimum permissions needed
4. **Token-Based**: Use JWT tokens for user authentication
5. **API Keys**: Use API keys for service-to-service communication
6. **Auditing**: Log all authentication events for security monitoring
7. **Stateless**: Maintain stateless authentication for scalability

## Authentication Mechanisms

### JWT Authentication

JSON Web Tokens (JWT) are used for user authentication:

```python
from datetime import datetime, timedelta
from typing import Dict, Optional, List
import os
import jwt
from jose import JWTError, jwt as jose_jwt
from passlib.context import CryptContext
from pydantic import BaseModel

# Models
class TokenData(BaseModel):
    """Token data extracted from JWT."""
    sub: str
    exp: int
    roles: List[str] = []
    permissions: List[str] = []
    client_id: Optional[str] = None

class User(BaseModel):
    """User model."""
    id: str
    username: str
    email: str
    full_name: Optional[str] = None
    disabled: bool = False
    roles: List[str] = []
    permissions: List[str] = []

# Configuration
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against a hash."""
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    """Hash a password."""
    return pwd_context.hash(password)

def create_access_token(
    data: Dict,
    expires_delta: Optional[timedelta] = None
) -> str:
    """
    Create a new JWT access token.
    
    Args:
        data: Data to encode in the token
        expires_delta: Optional token expiration time
        
    Returns:
        JWT token string
    """
    to_encode = data.copy()
    
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    
    return encoded_jwt

def verify_token(token: str) -> Optional[TokenData]:
    """
    Verify and decode a JWT token.
    
    Args:
        token: JWT token to verify
        
    Returns:
        TokenData if valid, None otherwise
    """
    try:
        # Decode the JWT
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        
        # Extract token data
        token_data = TokenData(
            sub=payload.get("sub"),
            exp=payload.get("exp"),
            roles=payload.get("roles", []),
            permissions=payload.get("permissions", []),
            client_id=payload.get("client_id")
        )
        
        # Check expiration
        if token_data.exp < datetime.utcnow().timestamp():
            return None
        
        return token_data
    except JWTError:
        return None
```

### API Key Authentication

API keys are used for service-to-service authentication:

```python
from typing import Optional, Dict
import hashlib
import hmac
import time
import uuid
import os
from pydantic import BaseModel

# Models
class ApiKey(BaseModel):
    """API key model."""
    id: str
    name: str
    prefix: str
    key_hash: str
    service_id: str
    permissions: list[str]
    expires_at: Optional[int] = None
    created_at: int
    last_used_at: Optional[int] = None

# API key service
class ApiKeyService:
    """Service for managing API keys."""
    
    def __init__(self, api_key_repository):
        """Initialize API key service."""
        self.repository = api_key_repository
        self.secret = os.getenv("API_KEY_SECRET", "")
    
    def generate_key(self) -> tuple[str, str]:
        """
        Generate a new API key with prefix.
        
        Returns:
            Tuple of (full key, prefix)
        """
        # Generate a random key
        key_uuid = uuid.uuid4().hex
        
        # Use first 8 characters as prefix
        prefix = key_uuid[:8]
        
        # Create full key by combining prefix and random string
        key = f"{prefix}.{uuid.uuid4().hex}"
        
        return key, prefix
    
    def hash_key(self, key: str) -> str:
        """
        Create a secure hash of an API key.
        
        Args:
            key: API key to hash
            
        Returns:
            Secure hash of the key
        """
        # Create an HMAC using the secret
        return hmac.new(
            self.secret.encode(),
            key.encode(),
            hashlib.sha256
        ).hexdigest()
    
    async def create_key(
        self,
        name: str,
        service_id: str,
        permissions: list[str],
        expires_in_days: Optional[int] = None
    ) -> tuple[ApiKey, str]:
        """
        Create a new API key.
        
        Args:
            name: Human-readable name for the key
            service_id: Service this key is for
            permissions: List of permissions for this key
            expires_in_days: Optional expiration in days
            
        Returns:
            Tuple of (API key record, full key)
        """
        # Generate key and prefix
        full_key, prefix = self.generate_key()
        
        # Hash the key
        key_hash = self.hash_key(full_key)
        
        # Calculate expiration
        expires_at = None
        if expires_in_days:
            expires_at = int(time.time()) + (expires_in_days * 86400)
        
        # Create API key record
        api_key = ApiKey(
            id=uuid.uuid4().hex,
            name=name,
            prefix=prefix,
            key_hash=key_hash,
            service_id=service_id,
            permissions=permissions,
            expires_at=expires_at,
            created_at=int(time.time())
        )
        
        # Save to repository
        await self.repository.create(api_key)
        
        return api_key, full_key
    
    async def validate_key(self, key: str) -> Optional[ApiKey]:
        """
        Validate an API key.
        
        Args:
            key: API key to validate
            
        Returns:
            ApiKey if valid, None otherwise
        """
        # Extract prefix
        parts = key.split(".")
        if len(parts) != 2:
            return None
        
        prefix = parts[0]
        
        # Find key by prefix
        keys = await self.repository.find_by_prefix(prefix)
        if not keys:
            return None
        
        # Hash the provided key
        key_hash = self.hash_key(key)
        
        # Find matching key
        for api_key in keys:
            if api_key.key_hash == key_hash:
                # Check if expired
                if api_key.expires_at and api_key.expires_at < int(time.time()):
                    return None
                
                # Update last used timestamp
                api_key.last_used_at = int(time.time())
                await self.repository.update(api_key)
                
                return api_key
        
        return None
    
    async def revoke_key(self, key_id: str) -> bool:
        """
        Revoke an API key.
        
        Args:
            key_id: ID of the key to revoke
            
        Returns:
            True if successful, False otherwise
        """
        # Delete key from repository
        return await self.repository.delete(key_id)
```

## FastAPI Authentication Implementation

The authentication is integrated with FastAPI for the API endpoints:

```python
from fastapi import FastAPI, Depends, HTTPException, status, Security
from fastapi.security import OAuth2PasswordBearer, APIKeyHeader
from typing import Optional

# Setup FastAPI app
app = FastAPI()

# Security schemes
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token", auto_error=False)
api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)

# Dependencies
async def get_current_user(token: str = Depends(oauth2_scheme)) -> Optional[User]:
    """
    Get current user from JWT token.
    
    Args:
        token: JWT token
        
    Returns:
        User if token is valid, None otherwise
    """
    if not token:
        return None
    
    token_data = verify_token(token)
    if not token_data:
        return None
    
    # Get user from database (implementation depends on your data access layer)
    user = await get_user_by_id(token_data.sub)
    
    if not user:
        return None
    
    return user

async def get_current_service(api_key: str = Security(api_key_header)) -> Optional[ApiKey]:
    """
    Get current service from API key.
    
    Args:
        api_key: API key
        
    Returns:
        ApiKey if valid, None otherwise
    """
    if not api_key:
        return None
    
    # Validate API key (implementation depends on your API key service)
    api_key_record = await api_key_service.validate_key(api_key)
    
    return api_key_record

async def get_current_identity(
    user: Optional[User] = Depends(get_current_user),
    service: Optional[ApiKey] = Depends(get_current_service)
) -> Dict:
    """
    Get current identity from either user or service authentication.
    
    Args:
        user: Authenticated user (from JWT)
        service: Authenticated service (from API key)
        
    Returns:
        Identity information
        
    Raises:
        HTTPException: If no valid authentication is provided
    """
    # Check for service authentication first
    if service:
        return {
            "type": "service",
            "id": service.service_id,
            "permissions": service.permissions
        }
    
    # Then check for user authentication
    if user:
        return {
            "type": "user",
            "id": user.id,
            "roles": user.roles,
            "permissions": user.permissions
        }
    
    # No authentication provided
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer or ApiKey"},
    )

# Authentication endpoints
@app.post("/token")
async def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends()):
    """
    Login endpoint to get JWT token.
    
    Args:
        form_data: Username and password
        
    Returns:
        JWT token
        
    Raises:
        HTTPException: If authentication fails
    """
    # Authenticate user (implementation depends on your user service)
    user = await authenticate_user(form_data.username, form_data.password)
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Create access token
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={
            "sub": user.id,
            "roles": user.roles,
            "permissions": user.permissions
        },
        expires_delta=access_token_expires
    )
    
    return {"access_token": access_token, "token_type": "bearer"}

# Protected endpoint example
@app.get("/me")
async def read_users_me(identity: Dict = Depends(get_current_identity)):
    """
    Get current identity information.
    
    Args:
        identity: Current identity
        
    Returns:
        Identity information
    """
    return identity
```

## AWS Cognito Integration

For production environments, the system can integrate with AWS Cognito for user management and authentication:

```python
import boto3
import base64
import json
import requests
from jose import jwk, jwt
from jose.utils import base64url_decode
from typing import Dict, Optional

class CognitoAuthenticator:
    """Authenticator for AWS Cognito."""
    
    def __init__(
        self,
        user_pool_id: str,
        client_id: str,
        client_secret: Optional[str] = None,
        region: str = "us-east-1"
    ):
        """
        Initialize Cognito authenticator.
        
        Args:
            user_pool_id: Cognito user pool ID
            client_id: Cognito client ID
            client_secret: Optional Cognito client secret
            region: AWS region
        """
        self.user_pool_id = user_pool_id
        self.client_id = client_id
        self.client_secret = client_secret
        self.region = region
        
        # Initialize Cognito client
        self.client = boto3.client("cognito-idp", region_name=region)
        
        # Get JWT keys
        keys_url = f"https://cognito-idp.{region}.amazonaws.com/{user_pool_id}/.well-known/jwks.json"
        response = requests.get(keys_url)
        self.keys = response.json()["keys"]
    
    async def authenticate(self, username: str, password: str) -> Dict:
        """
        Authenticate user with Cognito.
        
        Args:
            username: Username
            password: Password
            
        Returns:
            Authentication result with tokens
            
        Raises:
            Exception: If authentication fails
        """
        try:
            # Create auth parameters
            auth_params = {
                "USERNAME": username,
                "PASSWORD": password
            }
            
            # Add secret hash if client secret is provided
            if self.client_secret:
                secret_hash = self._generate_secret_hash(username)
                auth_params["SECRET_HASH"] = secret_hash
            
            # Authenticate with Cognito
            response = self.client.initiate_auth(
                ClientId=self.client_id,
                AuthFlow="USER_PASSWORD_AUTH",
                AuthParameters=auth_params
            )
            
            return response["AuthenticationResult"]
        except self.client.exceptions.NotAuthorizedException as e:
            raise Exception(f"Invalid username or password: {str(e)}")
        except self.client.exceptions.UserNotFoundException as e:
            raise Exception(f"User not found: {str(e)}")
        except Exception as e:
            raise Exception(f"Authentication failed: {str(e)}")
    
    async def verify_token(self, token: str) -> Optional[Dict]:
        """
        Verify Cognito JWT token.
        
        Args:
            token: JWT token
            
        Returns:
            Token claims if valid, None otherwise
        """
        # Get token header
        try:
            headers = jwt.get_unverified_header(token)
        except Exception:
            return None
        
        # Find matching key
        key = None
        for k in self.keys:
            if k["kid"] == headers["kid"]:
                key = k
                break
        
        if not key:
            return None
        
        # Verify token
        try:
            # Get public key
            public_key = jwk.construct(key)
            
            # Get message and signature
            message, encoded_signature = token.rsplit(".", 1)
            
            # Decode signature
            decoded_signature = base64url_decode(encoded_signature.encode())
            
            # Verify token
            if not public_key.verify(message.encode(), decoded_signature):
                return None
            
            # Get claims
            claims = jwt.get_unverified_claims(token)
            
            # Check audience
            if claims["aud"] != self.client_id:
                return None
            
            # Check issuer
            if claims["iss"] != f"https://cognito-idp.{self.region}.amazonaws.com/{self.user_pool_id}":
                return None
            
            # Check token type
            if claims["token_use"] != "access":
                return None
            
            # Check expiration
            if "exp" in claims and claims["exp"] < int(time.time()):
                return None
            
            return claims
        except Exception:
            return None
    
    def _generate_secret_hash(self, username: str) -> str:
        """
        Generate a secret hash for the user.
        
        Args:
            username: Username
            
        Returns:
            Secret hash
        """
        import hmac
        import hashlib
        
        message = username + self.client_id
        digest = hmac.new(
            self.client_secret.encode(),
            message.encode(),
            hashlib.sha256
        ).digest()
        
        return base64.b64encode(digest).decode()
```

## Authentication Flows

### User Authentication Flow

1. User provides username and password to the `/token` endpoint
2. System authenticates the user against the identity provider (internal database or Cognito)
3. If authentication is successful, the system generates a JWT token with user information
4. The token is returned to the user
5. For subsequent requests, the user includes the token in the `Authorization` header
6. The system validates the token and extracts user information

### Service Authentication Flow

1. Service includes its API key in the `X-API-Key` header for each request
2. The system validates the API key and extracts service information
3. If the API key is valid, the system grants access based on the key's permissions

## Permissions and Authorization

Authentication is closely tied to authorization:

```python
from fastapi import Depends, HTTPException, status
from typing import List, Callable, Dict

def has_permission(required_permission: str):
    """
    Dependency for checking if identity has specific permission.
    
    Args:
        required_permission: Required permission
        
    Returns:
        Dependency function
    """
    async def check_permission(identity: Dict = Depends(get_current_identity)):
        permissions = identity.get("permissions", [])
        
        # Check for exact match, wildcard match, or admin permission
        if (required_permission in permissions or 
            "admin:*" in permissions or 
            any(p.endswith(":*") and required_permission.startswith(p[:-1]) for p in permissions)):
            return identity
        
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Permission denied: {required_permission} required"
        )
    
    return check_permission

def has_role(required_role: str):
    """
    Dependency for checking if user has specific role.
    
    Args:
        required_role: Required role
        
    Returns:
        Dependency function
    """
    async def check_role(identity: Dict = Depends(get_current_identity)):
        # Only users have roles, services don't
        if identity.get("type") != "user":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role-based access is only available for users"
            )
        
        roles = identity.get("roles", [])
        
        if required_role in roles:
            return identity
        
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role denied: {required_role} required"
        )
    
    return check_role

# Example protected endpoint with permission check
@app.get("/documents/{document_id}")
async def get_document(
    document_id: str,
    identity: Dict = Depends(has_permission("documents:read"))
):
    """
    Get document endpoint.
    
    Args:
        document_id: Document ID
        identity: Current identity with permission check
        
    Returns:
        Document information
    """
    # Get document (implementation depends on your document service)
    document = await document_service.get_document(document_id)
    
    return document

# Example protected endpoint with role check
@app.post("/admin/users")
async def create_user(
    user_data: UserCreate,
    identity: Dict = Depends(has_role("admin"))
):
    """
    Create user endpoint (admin only).
    
    Args:
        user_data: User data
        identity: Current identity with role check
        
    Returns:
        Created user
    """
    # Create user (implementation depends on your user service)
    user = await user_service.create_user(user_data)
    
    return user
```

## Session Management

For web applications, the system implements session management:

```python
from fastapi import FastAPI, Depends, HTTPException, status, Cookie, Response
from typing import Optional
import uuid
import time

# Session store (in-memory for demonstration, use Redis or similar in production)
sessions = {}

# Session cleanup
def cleanup_expired_sessions():
    """Remove expired sessions."""
    current_time = time.time()
    expired_keys = [k for k, v in sessions.items() if v.get("expires_at", 0) < current_time]
    for key in expired_keys:
        del sessions[key]

# Session management
async def create_session(user_id: str, response: Response, expires_in: int = 3600):
    """
    Create a new session.
    
    Args:
        user_id: User ID
        response: FastAPI response
        expires_in: Session expiration time in seconds
        
    Returns:
        Session ID
    """
    # Generate session ID
    session_id = str(uuid.uuid4())
    
    # Create session
    expires_at = time.time() + expires_in
    sessions[session_id] = {
        "user_id": user_id,
        "created_at": time.time(),
        "expires_at": expires_at
    }
    
    # Set session cookie
    response.set_cookie(
        key="session_id",
        value=session_id,
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=expires_in
    )
    
    return session_id

async def get_session(session_id: Optional[str] = Cookie(None)) -> Optional[Dict]:
    """
    Get session from session ID.
    
    Args:
        session_id: Session ID cookie
        
    Returns:
        Session if valid, None otherwise
    """
    # Clean up expired sessions periodically
    cleanup_expired_sessions()
    
    if not session_id or session_id not in sessions:
        return None
    
    session = sessions[session_id]
    
    # Check if session is expired
    if session.get("expires_at", 0) < time.time():
        del sessions[session_id]
        return None
    
    return session

async def end_session(session_id: str, response: Response):
    """
    End a session.
    
    Args:
        session_id: Session ID
        response: FastAPI response
        
    Returns:
        True if successful, False otherwise
    """
    if session_id in sessions:
        del sessions[session_id]
    
    # Clear session cookie
    response.delete_cookie(key="session_id")
    
    return True
```

## Multi-Factor Authentication

For enhanced security, the system supports multi-factor authentication:

```python
import pyotp
import qrcode
import base64
import io
from fastapi import HTTPException, status

class MFAService:
    """Service for managing multi-factor authentication."""
    
    def __init__(self, user_repository):
        """Initialize MFA service."""
        self.repository = user_repository
    
    async def generate_totp_secret(self, user_id: str, issuer: str = "AI Processors") -> Dict:
        """
        Generate a new TOTP secret for a user.
        
        Args:
            user_id: User ID
            issuer: Issuer name for TOTP
            
        Returns:
            TOTP configuration with secret and QR code
        """
        # Get user
        user = await self.repository.get(user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        
        # Generate TOTP secret
        secret = pyotp.random_base32()
        
        # Create TOTP URI
        totp = pyotp.TOTP(secret)
        uri = totp.provisioning_uri(name=user.email, issuer_name=issuer)
        
        # Generate QR code
        qr = qrcode.QRCode(
            version=1,
            error_correction=qrcode.constants.ERROR_CORRECT_L,
            box_size=10,
            border=4,
        )
        qr.add_data(uri)
        qr.make(fit=True)
        
        img = qr.make_image(fill_color="black", back_color="white")
        
        # Convert image to base64
        buffered = io.BytesIO()
        img.save(buffered)
        img_str = base64.b64encode(buffered.getvalue()).decode()
        
        return {
            "secret": secret,
            "uri": uri,
            "qr_code": f"data:image/png;base64,{img_str}"
        }
    
    async def verify_totp(self, user_id: str, code: str) -> bool:
        """
        Verify a TOTP code.
        
        Args:
            user_id: User ID
            code: TOTP code
            
        Returns:
            True if code is valid, False otherwise
        """
        # Get user
        user = await self.repository.get(user_id)
        if not user or not user.totp_secret:
            return False
        
        # Verify code
        totp = pyotp.TOTP(user.totp_secret)
        return totp.verify(code)
    
    async def enable_mfa(self, user_id: str, code: str) -> bool:
        """
        Enable MFA for a user.
        
        Args:
            user_id: User ID
            code: TOTP code to verify
            
        Returns:
            True if successful, False otherwise
        """
        # Get user
        user = await self.repository.get(user_id)
        if not user or not user.totp_secret:
            return False
        
        # Verify code
        if not await self.verify_totp(user_id, code):
            return False
        
        # Update user
        user.mfa_enabled = True
        await self.repository.update(user)
        
        return True
    
    async def disable_mfa(self, user_id: str) -> bool:
        """
        Disable MFA for a user.
        
        Args:
            user_id: User ID
            
        Returns:
            True if successful, False otherwise
        """
        # Get user
        user = await self.repository.get(user_id)
        if not user:
            return False
        
        # Update user
        user.mfa_enabled = False
        user.totp_secret = None
        await self.repository.update(user)
        
        return True
```

## Logging and Auditing

All authentication events are logged for security auditing:

```python
import logging
import json
import time
from datetime import datetime
from typing import Dict

class AuthLogger:
    """Logger for authentication events."""
    
    def __init__(self, log_file: str = "auth.log"):
        """Initialize authentication logger."""
        self.logger = logging.getLogger("auth")
        
        # Configure logger
        handler = logging.FileHandler(log_file)
        formatter = logging.Formatter("%(asctime)s - %(levelname)s - %(message)s")
        handler.setFormatter(formatter)
        self.logger.addHandler(handler)
        self.logger.setLevel(logging.INFO)
    
    def log_login(self, user_id: str, success: bool, ip_address: str, user_agent: str, **kwargs):
        """
        Log a login attempt.
        
        Args:
            user_id: User ID or username
            success: Whether login was successful
            ip_address: Client IP address
            user_agent: Client user agent
            **kwargs: Additional data to log
        """
        event = {
            "event": "login",
            "timestamp": datetime.utcnow().isoformat(),
            "user_id": user_id,
            "success": success,
            "ip_address": ip_address,
            "user_agent": user_agent,
            **kwargs
        }
        
        level = logging.INFO if success else logging.WARNING
        self.logger.log(level, json.dumps(event))
    
    def log_logout(self, user_id: str, ip_address: str, session_duration: float, **kwargs):
        """
        Log a logout event.
        
        Args:
            user_id: User ID
            ip_address: Client IP address
            session_duration: Session duration in seconds
            **kwargs: Additional data to log
        """
        event = {
            "event": "logout",
            "timestamp": datetime.utcnow().isoformat(),
            "user_id": user_id,
            "ip_address": ip_address,
            "session_duration": session_duration,
            **kwargs
        }
        
        self.logger.info(json.dumps(event))
    
    def log_api_key_usage(self, service_id: str, api_key_id: str, endpoint: str, success: bool, **kwargs):
        """
        Log API key usage.
        
        Args:
            service_id: Service ID
            api_key_id: API key ID
            endpoint: API endpoint
            success: Whether request was successful
            **kwargs: Additional data to log
        """
        event = {
            "event": "api_key_usage",
            "timestamp": datetime.utcnow().isoformat(),
            "service_id": service_id,
            "api_key_id": api_key_id,
            "endpoint": endpoint,
            "success": success,
            **kwargs
        }
        
        level = logging.INFO if success else logging.WARNING
        self.logger.log(level, json.dumps(event))
    
    def log_mfa_event(self, user_id: str, event_type: str, success: bool, ip_address: str, **kwargs):
        """
        Log an MFA-related event.
        
        Args:
            user_id: User ID
            event_type: MFA event type (setup, verify, disable)
            success: Whether event was successful
            ip_address: Client IP address
            **kwargs: Additional data to log
        """
        event = {
            "event": f"mfa_{event_type}",
            "timestamp": datetime.utcnow().isoformat(),
            "user_id": user_id,
            "success": success,
            "ip_address": ip_address,
            **kwargs
        }
        
        level = logging.INFO if success else logging.WARNING
        self.logger.log(level, json.dumps(event))
```

## Security Considerations

1. **Token Security**:
   - Keep JWT secret key secure and rotate regularly
   - Set short expiration times for JWTs
   - Use HTTPS for all communications
   - Store tokens securely on the client side

2. **Password Security**:
   - Use strong password hashing (bcrypt)
   - Implement password complexity requirements
   - Support multi-factor authentication
   - Implement account lockout after failed attempts

3. **API Key Security**:
   - Use secure key generation
   - Hash API keys for storage
   - Set expiration for API keys
   - Limit API key permissions
   - Rotate API keys regularly

4. **Session Security**:
   - Use secure cookies (HttpOnly, Secure, SameSite)
   - Set reasonable session timeouts
   - Implement session validation
   - Support session revocation

5. **Logging and Monitoring**:
   - Log all authentication events
   - Monitor for suspicious activity
   - Alert on potential security incidents
   - Implement rate limiting for authentication endpoints

## References

1. [FastAPI Security Documentation](https://fastapi.tiangolo.com/tutorial/security/)
2. [JWT Best Practices](https://auth0.com/blog/a-look-at-the-latest-draft-for-jwt-bcp/)
3. [AWS Cognito Documentation](https://docs.aws.amazon.com/cognito/latest/developerguide/what-is-amazon-cognito.html)
4. [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
5. [Python Passlib Documentation](https://passlib.readthedocs.io/en/stable/)
6. [Time-based One-Time Password Algorithm (TOTP)](https://tools.ietf.org/html/rfc6238)