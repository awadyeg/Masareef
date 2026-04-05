from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, Request, Response, HTTPException
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
import uuid
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field
from typing import List, Optional

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

JWT_ALGORITHM = "HS256"

CATEGORIES = [
    "Dining", "Drinks", "Groceries", "Snacks", "Clothes", "Entertainment",
    "Bills & Fees", "Gifts", "Work", "Travel", "Electronics", "Sports",
    "Fines", "Health care", "Home Assets", "Parking", "Laundry", "Investment",
    "Home cleaning", "Family Support", "Fuel", "3zoma", "Salary", "Money transfers"
]

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ─── Auth Utilities ───

def get_jwt_secret():
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(minutes=15), "type": "access"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def set_auth_cookies(response: Response, access_token: str, refresh_token: str):
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ─── Pydantic Models ───

class RegisterInput(BaseModel):
    email: str
    password: str
    name: str

class LoginInput(BaseModel):
    email: str
    password: str

class TransactionCreate(BaseModel):
    type: str  # "expense" or "income"
    amount: float
    category: str
    note: Optional[str] = ""
    date: str  # ISO date string "YYYY-MM-DD"

class TransactionUpdate(BaseModel):
    type: Optional[str] = None
    amount: Optional[float] = None
    category: Optional[str] = None
    note: Optional[str] = None
    date: Optional[str] = None

class LoanCreate(BaseModel):
    type: str  # "owes_me" or "i_owe"
    person_name: str
    total_amount: float
    due_date: Optional[str] = None
    note: Optional[str] = ""

class LoanUpdate(BaseModel):
    person_name: Optional[str] = None
    total_amount: Optional[float] = None
    due_date: Optional[str] = None
    note: Optional[str] = None
    status: Optional[str] = None

class LoanPaymentCreate(BaseModel):
    amount: float
    date: str
    note: Optional[str] = ""

# ─── Auth Routes ───

@api_router.post("/auth/register")
async def register(input: RegisterInput, response: Response):
    email = input.email.strip().lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    if len(input.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    user_doc = {
        "email": email,
        "password_hash": hash_password(input.password),
        "name": input.name.strip(),
        "role": "user",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    set_auth_cookies(response, access_token, refresh_token)
    return {"_id": user_id, "email": email, "name": input.name.strip(), "role": "user"}

@api_router.post("/auth/login")
async def login(input: LoginInput, request: Request, response: Response):
    email = input.email.strip().lower()
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"
    # Brute force check
    attempt = await db.login_attempts.find_one({"identifier": identifier}, {"_id": 0})
    if attempt and attempt.get("count", 0) >= 5:
        locked_until = attempt.get("locked_until")
        if locked_until and datetime.now(timezone.utc) < datetime.fromisoformat(locked_until):
            raise HTTPException(status_code=429, detail="Too many attempts. Try again in 15 minutes.")
        else:
            await db.login_attempts.delete_one({"identifier": identifier})
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(input.password, user["password_hash"]):
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {"$inc": {"count": 1}, "$set": {"locked_until": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()}},
            upsert=True
        )
        raise HTTPException(status_code=401, detail="Invalid email or password")
    await db.login_attempts.delete_one({"identifier": identifier})
    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    set_auth_cookies(response, access_token, refresh_token)
    return {"_id": user_id, "email": email, "name": user.get("name", ""), "role": user.get("role", "user")}

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"message": "Logged out"}

@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return user

@api_router.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user_id = str(user["_id"])
        new_access = create_access_token(user_id, user["email"])
        response.set_cookie(key="access_token", value=new_access, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
        return {"message": "Token refreshed"}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

# ─── Transaction Routes ───

@api_router.post("/transactions", status_code=201)
async def create_transaction(input: TransactionCreate, request: Request):
    user = await get_current_user(request)
    if input.type not in ("expense", "income"):
        raise HTTPException(status_code=400, detail="Type must be 'expense' or 'income'")
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["_id"],
        "type": input.type,
        "amount": abs(input.amount),
        "category": input.category,
        "note": input.note or "",
        "date": input.date,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.transactions.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}

@api_router.get("/transactions")
async def list_transactions(request: Request, month: Optional[int] = None, year: Optional[int] = None, category: Optional[str] = None):
    user = await get_current_user(request)
    query = {"user_id": user["_id"]}
    if month and year:
        start = f"{year:04d}-{month:02d}-01"
        if month == 12:
            end = f"{year + 1:04d}-01-01"
        else:
            end = f"{year:04d}-{month + 1:02d}-01"
        query["date"] = {"$gte": start, "$lt": end}
    if category:
        query["category"] = category
    items = await db.transactions.find(query, {"_id": 0}).sort("date", -1).to_list(500)
    return items

@api_router.delete("/transactions/{transaction_id}")
async def delete_transaction(transaction_id: str, request: Request):
    user = await get_current_user(request)
    result = await db.transactions.delete_one({"id": transaction_id, "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"message": "Deleted"}

@api_router.put("/transactions/{transaction_id}")
async def update_transaction(transaction_id: str, input: TransactionUpdate, request: Request):
    user = await get_current_user(request)
    update_fields = {k: v for k, v in input.model_dump().items() if v is not None}
    if not update_fields:
        raise HTTPException(status_code=400, detail="No fields to update")
    if "amount" in update_fields:
        update_fields["amount"] = abs(update_fields["amount"])
    result = await db.transactions.update_one({"id": transaction_id, "user_id": user["_id"]}, {"$set": update_fields})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Transaction not found")
    updated = await db.transactions.find_one({"id": transaction_id}, {"_id": 0})
    return updated

# ─── Loan Routes ───

@api_router.post("/loans", status_code=201)
async def create_loan(input: LoanCreate, request: Request):
    user = await get_current_user(request)
    if input.type not in ("owes_me", "i_owe"):
        raise HTTPException(status_code=400, detail="Type must be 'owes_me' or 'i_owe'")
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["_id"],
        "type": input.type,
        "person_name": input.person_name.strip(),
        "total_amount": abs(input.total_amount),
        "paid_amount": 0.0,
        "due_date": input.due_date or "",
        "note": input.note or "",
        "status": "active",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.loans.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}

@api_router.get("/loans")
async def list_loans(request: Request, type: Optional[str] = None, status: Optional[str] = None):
    user = await get_current_user(request)
    query = {"user_id": user["_id"]}
    if type:
        query["type"] = type
    if status:
        query["status"] = status
    else:
        query["status"] = "active"
    items = await db.loans.find(query, {"_id": 0}).sort("created_at", -1).to_list(200)
    return items

@api_router.get("/loans/{loan_id}")
async def get_loan(loan_id: str, request: Request):
    user = await get_current_user(request)
    loan = await db.loans.find_one({"id": loan_id, "user_id": user["_id"]}, {"_id": 0})
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    payments = await db.loan_payments.find({"loan_id": loan_id}, {"_id": 0}).sort("date", -1).to_list(100)
    loan["payments"] = payments
    return loan

@api_router.put("/loans/{loan_id}")
async def update_loan(loan_id: str, input: LoanUpdate, request: Request):
    user = await get_current_user(request)
    update_fields = {k: v for k, v in input.model_dump().items() if v is not None}
    if not update_fields:
        raise HTTPException(status_code=400, detail="No fields to update")
    if "total_amount" in update_fields:
        update_fields["total_amount"] = abs(update_fields["total_amount"])
    result = await db.loans.update_one({"id": loan_id, "user_id": user["_id"]}, {"$set": update_fields})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Loan not found")
    updated = await db.loans.find_one({"id": loan_id}, {"_id": 0})
    return updated

@api_router.delete("/loans/{loan_id}")
async def delete_loan(loan_id: str, request: Request):
    user = await get_current_user(request)
    result = await db.loans.delete_one({"id": loan_id, "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Loan not found")
    await db.loan_payments.delete_many({"loan_id": loan_id})
    return {"message": "Deleted"}

@api_router.post("/loans/{loan_id}/payments")
async def add_loan_payment(loan_id: str, input: LoanPaymentCreate, request: Request):
    user = await get_current_user(request)
    loan = await db.loans.find_one({"id": loan_id, "user_id": user["_id"]})
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    payment_doc = {
        "id": str(uuid.uuid4()),
        "loan_id": loan_id,
        "user_id": user["_id"],
        "amount": abs(input.amount),
        "date": input.date,
        "note": input.note or "",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.loan_payments.insert_one(payment_doc)
    new_paid = loan.get("paid_amount", 0) + abs(input.amount)
    update_data = {"paid_amount": new_paid}
    if new_paid >= loan["total_amount"]:
        update_data["status"] = "settled"
    await db.loans.update_one({"id": loan_id}, {"$set": update_data})
    return {k: v for k, v in payment_doc.items() if k != "_id"}

@api_router.get("/loans/{loan_id}/payments")
async def get_loan_payments(loan_id: str, request: Request):
    user = await get_current_user(request)
    loan = await db.loans.find_one({"id": loan_id, "user_id": user["_id"]})
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    payments = await db.loan_payments.find({"loan_id": loan_id}, {"_id": 0}).sort("date", -1).to_list(100)
    return payments

# ─── Dashboard Route ───

@api_router.get("/dashboard/summary")
async def get_dashboard_summary(request: Request):
    user = await get_current_user(request)
    user_id = user["_id"]
    now = datetime.now(timezone.utc)
    month_start = f"{now.year:04d}-{now.month:02d}-01"
    if now.month == 12:
        month_end = f"{now.year + 1:04d}-01-01"
    else:
        month_end = f"{now.year:04d}-{now.month + 1:02d}-01"

    projection = {"_id": 0, "type": 1, "amount": 1, "date": 1, "category": 1, "id": 1, "note": 1}
    all_txns = await db.transactions.find({"user_id": user_id}, projection).to_list(1000)
    total_income = sum(t["amount"] for t in all_txns if t["type"] == "income")
    total_expenses = sum(t["amount"] for t in all_txns if t["type"] == "expense")

    month_txns = [t for t in all_txns if month_start <= t["date"] < month_end]
    month_income = sum(t["amount"] for t in month_txns if t["type"] == "income")
    month_expenses = sum(t["amount"] for t in month_txns if t["type"] == "expense")

    cat_map = {}
    for t in month_txns:
        if t["type"] == "expense":
            cat_map[t["category"]] = cat_map.get(t["category"], 0) + t["amount"]
    category_breakdown = sorted([{"category": k, "amount": v} for k, v in cat_map.items()], key=lambda x: -x["amount"])

    recent = sorted(all_txns, key=lambda x: x["date"], reverse=True)[:5]

    active_loans = await db.loans.find({"user_id": user_id, "status": "active"}, {"_id": 0}).to_list(200)
    loans_owed_to_me = sum(l["total_amount"] - l.get("paid_amount", 0) for l in active_loans if l["type"] == "owes_me")
    loans_i_owe = sum(l["total_amount"] - l.get("paid_amount", 0) for l in active_loans if l["type"] == "i_owe")

    return {
        "total_income": total_income,
        "total_expenses": total_expenses,
        "balance": total_income - total_expenses,
        "month_income": month_income,
        "month_expenses": month_expenses,
        "month_balance": month_income - month_expenses,
        "category_breakdown": category_breakdown[:8],
        "recent_transactions": recent,
        "active_loans_count": len(active_loans),
        "loans_owed_to_me": loans_owed_to_me,
        "loans_i_owe": loans_i_owe,
    }

@api_router.get("/categories")
async def get_categories():
    return CATEGORIES

# ─── Startup ───

@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.transactions.create_index([("user_id", 1), ("date", -1)])
    await db.loans.create_index([("user_id", 1), ("status", 1)])
    await db.loan_payments.create_index("loan_id")
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@example.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Admin",
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        logger.info(f"Admin user seeded: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logger.info("Admin password updated")
    # Write test credentials
    os.makedirs("/app/memory", exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write(f"# Test Credentials\n\n")
        f.write(f"## Admin\n- Email: {admin_email}\n- Password: {admin_password}\n- Role: admin\n\n")
        f.write(f"## Auth Endpoints\n- POST /api/auth/register\n- POST /api/auth/login\n- POST /api/auth/logout\n- GET /api/auth/me\n- POST /api/auth/refresh\n")

app.include_router(api_router)

cors_raw = os.environ.get("CORS_ORIGINS", "http://localhost:3000")
cors_origins = [o.strip() for o in cors_raw.split(",")]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
