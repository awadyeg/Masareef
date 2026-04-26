from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
from io import BytesIO
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'expense-tracker-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24 * 7  # 7 days

# Create the main app
app = FastAPI(title="Expense Tracker API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    name: str
    currency: str = "EGP"
    theme: str = "dark"
    created_at: str

class UserSettings(BaseModel):
    currency: Optional[str] = None
    theme: Optional[str] = None
    name: Optional[str] = None

class CategoryCreate(BaseModel):
    name: str
    type: str  # "income" or "expense"
    icon: Optional[str] = "Wallet"
    color: Optional[str] = "#22c55e"

class CategoryResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    type: str
    icon: str
    color: str
    user_id: str
    is_default: bool = False

class TransactionCreate(BaseModel):
    amount: float
    type: str  # "income" or "expense"
    category_id: str
    description: Optional[str] = ""
    date: str  # ISO date string
    notes: Optional[str] = ""

class TransactionUpdate(BaseModel):
    amount: Optional[float] = None
    type: Optional[str] = None
    category_id: Optional[str] = None
    description: Optional[str] = None
    date: Optional[str] = None
    notes: Optional[str] = None

class TransactionResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    amount: float
    type: str
    category_id: str
    category_name: Optional[str] = None
    category_icon: Optional[str] = None
    category_color: Optional[str] = None
    description: str
    date: str
    notes: str
    user_id: str
    created_at: str

class BudgetCreate(BaseModel):
    category_id: str
    amount: float
    period: str  # "monthly" or "yearly"

class BudgetUpdate(BaseModel):
    amount: Optional[float] = None
    period: Optional[str] = None

class BudgetResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    category_id: str
    category_name: Optional[str] = None
    amount: float
    spent: float = 0
    period: str
    user_id: str

class RecurringCreate(BaseModel):
    amount: float
    type: str
    category_id: str
    description: str
    frequency: str  # "daily", "weekly", "monthly", "yearly"
    next_date: str
    is_active: bool = True

class RecurringUpdate(BaseModel):
    amount: Optional[float] = None
    type: Optional[str] = None
    category_id: Optional[str] = None
    description: Optional[str] = None
    frequency: Optional[str] = None
    next_date: Optional[str] = None
    is_active: Optional[bool] = None

class RecurringResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    amount: float
    type: str
    category_id: str
    category_name: Optional[str] = None
    description: str
    frequency: str
    next_date: str
    is_active: bool
    user_id: str

# ==================== AUTH HELPERS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ==================== DEFAULT CATEGORIES ====================

DEFAULT_CATEGORIES = [
    # Income categories
    {"name": "Salary", "type": "income", "icon": "Briefcase", "color": "#22c55e"},
    {"name": "Financial Help", "type": "income", "icon": "Heart", "color": "#3b82f6"},
    {"name": "Savings Withdrawal", "type": "income", "icon": "PiggyBank", "color": "#a855f7"},
    {"name": "Other Income", "type": "income", "icon": "Plus", "color": "#06b6d4"},
    # Expense categories
    {"name": "Rental", "type": "expense", "icon": "Home", "color": "#ef4444"},
    {"name": "Gas Bill", "type": "expense", "icon": "Flame", "color": "#f97316"},
    {"name": "Electricity Bill", "type": "expense", "icon": "Zap", "color": "#eab308"},
    {"name": "Telecom & Internet", "type": "expense", "icon": "Wifi", "color": "#8b5cf6"},
    {"name": "Subscriptions", "type": "expense", "icon": "CreditCard", "color": "#ec4899"},
    {"name": "Groceries", "type": "expense", "icon": "ShoppingCart", "color": "#10b981"},
    {"name": "Pharma & Health", "type": "expense", "icon": "Heart", "color": "#f43f5e"},
    {"name": "Transportation", "type": "expense", "icon": "Car", "color": "#6366f1"},
    {"name": "Family Expenses", "type": "expense", "icon": "Users", "color": "#14b8a6"},
    {"name": "Pocket Money", "type": "expense", "icon": "Wallet", "color": "#f59e0b"},
    {"name": "Going Out", "type": "expense", "icon": "Coffee", "color": "#84cc16"},
    {"name": "Online Shopping", "type": "expense", "icon": "ShoppingBag", "color": "#d946ef"},
    {"name": "Gym", "type": "expense", "icon": "Dumbbell", "color": "#0ea5e9"},
    {"name": "Other Expenses", "type": "expense", "icon": "MoreHorizontal", "color": "#64748b"},
]

async def create_default_categories(user_id: str):
    for cat in DEFAULT_CATEGORIES:
        await db.categories.insert_one({
            "id": str(uuid.uuid4()),
            "name": cat["name"],
            "type": cat["type"],
            "icon": cat["icon"],
            "color": cat["color"],
            "user_id": user_id,
            "is_default": True
        })

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register")
async def register(data: UserCreate):
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "email": data.email,
        "password": hash_password(data.password),
        "name": data.name,
        "currency": "EGP",
        "theme": "dark",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user)
    await create_default_categories(user_id)
    
    token = create_token(user_id)
    return {"token": token, "user": UserResponse(**user).model_dump()}

@api_router.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["id"])
    del user["password"]
    return {"token": token, "user": user}

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return user

@api_router.put("/auth/settings")
async def update_settings(settings: UserSettings, user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in settings.model_dump().items() if v is not None}
    if update_data:
        await db.users.update_one({"id": user["id"]}, {"$set": update_data})
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password": 0})
    return updated

# ==================== CATEGORY ROUTES ====================

@api_router.get("/categories", response_model=List[CategoryResponse])
async def get_categories(user: dict = Depends(get_current_user)):
    categories = await db.categories.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)
    return categories

@api_router.post("/categories", response_model=CategoryResponse)
async def create_category(data: CategoryCreate, user: dict = Depends(get_current_user)):
    category = {
        "id": str(uuid.uuid4()),
        "name": data.name,
        "type": data.type,
        "icon": data.icon or "Wallet",
        "color": data.color or "#22c55e",
        "user_id": user["id"],
        "is_default": False
    }
    await db.categories.insert_one(category)
    return CategoryResponse(**category)

@api_router.put("/categories/{category_id}", response_model=CategoryResponse)
async def update_category(category_id: str, data: CategoryCreate, user: dict = Depends(get_current_user)):
    result = await db.categories.update_one(
        {"id": category_id, "user_id": user["id"]},
        {"$set": {"name": data.name, "type": data.type, "icon": data.icon, "color": data.color}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    category = await db.categories.find_one({"id": category_id}, {"_id": 0})
    return CategoryResponse(**category)

@api_router.delete("/categories/{category_id}")
async def delete_category(category_id: str, user: dict = Depends(get_current_user)):
    # Check if category has transactions
    tx_count = await db.transactions.count_documents({"category_id": category_id, "user_id": user["id"]})
    if tx_count > 0:
        raise HTTPException(status_code=400, detail="Cannot delete category with transactions")
    
    result = await db.categories.delete_one({"id": category_id, "user_id": user["id"], "is_default": False})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found or is a default category")
    return {"message": "Category deleted"}

# ==================== TRANSACTION ROUTES ====================

@api_router.get("/transactions", response_model=List[TransactionResponse])
async def get_transactions(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    type: Optional[str] = None,
    category_id: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    query = {"user_id": user["id"]}
    if start_date:
        query["date"] = {"$gte": start_date}
    if end_date:
        query.setdefault("date", {})["$lte"] = end_date
    if type:
        query["type"] = type
    if category_id:
        query["category_id"] = category_id
    
    transactions = await db.transactions.find(query, {"_id": 0}).sort("date", -1).to_list(10000)
    
    # Enrich with category info
    categories = {c["id"]: c for c in await db.categories.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)}
    for tx in transactions:
        cat = categories.get(tx.get("category_id"))
        if cat:
            tx["category_name"] = cat["name"]
            tx["category_icon"] = cat["icon"]
            tx["category_color"] = cat["color"]
    
    return transactions

@api_router.post("/transactions", response_model=TransactionResponse)
async def create_transaction(data: TransactionCreate, user: dict = Depends(get_current_user)):
    transaction = {
        "id": str(uuid.uuid4()),
        "amount": data.amount,
        "type": data.type,
        "category_id": data.category_id,
        "description": data.description or "",
        "date": data.date,
        "notes": data.notes or "",
        "user_id": user["id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.transactions.insert_one(transaction)
    
    # Get category info
    cat = await db.categories.find_one({"id": data.category_id}, {"_id": 0})
    if cat:
        transaction["category_name"] = cat["name"]
        transaction["category_icon"] = cat["icon"]
        transaction["category_color"] = cat["color"]
    
    return TransactionResponse(**transaction)

@api_router.put("/transactions/{transaction_id}", response_model=TransactionResponse)
async def update_transaction(transaction_id: str, data: TransactionUpdate, user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No data to update")
    
    result = await db.transactions.update_one(
        {"id": transaction_id, "user_id": user["id"]},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    transaction = await db.transactions.find_one({"id": transaction_id}, {"_id": 0})
    cat = await db.categories.find_one({"id": transaction.get("category_id")}, {"_id": 0})
    if cat:
        transaction["category_name"] = cat["name"]
        transaction["category_icon"] = cat["icon"]
        transaction["category_color"] = cat["color"]
    
    return TransactionResponse(**transaction)

@api_router.delete("/transactions/{transaction_id}")
async def delete_transaction(transaction_id: str, user: dict = Depends(get_current_user)):
    result = await db.transactions.delete_one({"id": transaction_id, "user_id": user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"message": "Transaction deleted"}

# ==================== BUDGET ROUTES ====================

@api_router.get("/budgets", response_model=List[BudgetResponse])
async def get_budgets(user: dict = Depends(get_current_user)):
    budgets = await db.budgets.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)
    
    # Calculate spent amounts
    now = datetime.now(timezone.utc)
    categories = {c["id"]: c for c in await db.categories.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)}
    
    for budget in budgets:
        cat = categories.get(budget.get("category_id"))
        if cat:
            budget["category_name"] = cat["name"]
        
        # Calculate period start
        if budget["period"] == "monthly":
            period_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
        else:  # yearly
            period_start = now.replace(month=1, day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
        
        # Sum expenses for this category in the period
        pipeline = [
            {"$match": {
                "user_id": user["id"],
                "category_id": budget["category_id"],
                "type": "expense",
                "date": {"$gte": period_start}
            }},
            {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
        ]
        result = await db.transactions.aggregate(pipeline).to_list(1)
        budget["spent"] = result[0]["total"] if result else 0
    
    return budgets

@api_router.post("/budgets", response_model=BudgetResponse)
async def create_budget(data: BudgetCreate, user: dict = Depends(get_current_user)):
    # Check if budget already exists for this category
    existing = await db.budgets.find_one({
        "user_id": user["id"],
        "category_id": data.category_id,
        "period": data.period
    })
    if existing:
        raise HTTPException(status_code=400, detail="Budget already exists for this category and period")
    
    budget = {
        "id": str(uuid.uuid4()),
        "category_id": data.category_id,
        "amount": data.amount,
        "period": data.period,
        "user_id": user["id"]
    }
    await db.budgets.insert_one(budget)
    
    cat = await db.categories.find_one({"id": data.category_id}, {"_id": 0})
    budget["category_name"] = cat["name"] if cat else None
    budget["spent"] = 0
    
    return BudgetResponse(**budget)

@api_router.put("/budgets/{budget_id}", response_model=BudgetResponse)
async def update_budget(budget_id: str, data: BudgetUpdate, user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No data to update")
    
    result = await db.budgets.update_one(
        {"id": budget_id, "user_id": user["id"]},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Budget not found")
    
    budget = await db.budgets.find_one({"id": budget_id}, {"_id": 0})
    cat = await db.categories.find_one({"id": budget.get("category_id")}, {"_id": 0})
    budget["category_name"] = cat["name"] if cat else None
    budget["spent"] = 0
    
    return BudgetResponse(**budget)

@api_router.delete("/budgets/{budget_id}")
async def delete_budget(budget_id: str, user: dict = Depends(get_current_user)):
    result = await db.budgets.delete_one({"id": budget_id, "user_id": user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Budget not found")
    return {"message": "Budget deleted"}

# ==================== RECURRING TRANSACTION ROUTES ====================

@api_router.get("/recurring", response_model=List[RecurringResponse])
async def get_recurring(user: dict = Depends(get_current_user)):
    recurring = await db.recurring.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)
    
    categories = {c["id"]: c for c in await db.categories.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)}
    for rec in recurring:
        cat = categories.get(rec.get("category_id"))
        if cat:
            rec["category_name"] = cat["name"]
    
    return recurring

@api_router.post("/recurring", response_model=RecurringResponse)
async def create_recurring(data: RecurringCreate, user: dict = Depends(get_current_user)):
    recurring = {
        "id": str(uuid.uuid4()),
        "amount": data.amount,
        "type": data.type,
        "category_id": data.category_id,
        "description": data.description,
        "frequency": data.frequency,
        "next_date": data.next_date,
        "is_active": data.is_active,
        "user_id": user["id"]
    }
    await db.recurring.insert_one(recurring)
    
    cat = await db.categories.find_one({"id": data.category_id}, {"_id": 0})
    recurring["category_name"] = cat["name"] if cat else None
    
    return RecurringResponse(**recurring)

@api_router.put("/recurring/{recurring_id}", response_model=RecurringResponse)
async def update_recurring(recurring_id: str, data: RecurringUpdate, user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No data to update")
    
    result = await db.recurring.update_one(
        {"id": recurring_id, "user_id": user["id"]},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Recurring transaction not found")
    
    recurring = await db.recurring.find_one({"id": recurring_id}, {"_id": 0})
    cat = await db.categories.find_one({"id": recurring.get("category_id")}, {"_id": 0})
    recurring["category_name"] = cat["name"] if cat else None
    
    return RecurringResponse(**recurring)

@api_router.delete("/recurring/{recurring_id}")
async def delete_recurring(recurring_id: str, user: dict = Depends(get_current_user)):
    result = await db.recurring.delete_one({"id": recurring_id, "user_id": user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Recurring transaction not found")
    return {"message": "Recurring transaction deleted"}

@api_router.post("/recurring/{recurring_id}/apply")
async def apply_recurring(recurring_id: str, user: dict = Depends(get_current_user)):
    """Manually apply a recurring transaction and update next_date"""
    recurring = await db.recurring.find_one({"id": recurring_id, "user_id": user["id"]}, {"_id": 0})
    if not recurring:
        raise HTTPException(status_code=404, detail="Recurring transaction not found")
    
    # Create the transaction
    transaction = {
        "id": str(uuid.uuid4()),
        "amount": recurring["amount"],
        "type": recurring["type"],
        "category_id": recurring["category_id"],
        "description": recurring["description"],
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "notes": "Auto-generated from recurring",
        "user_id": user["id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.transactions.insert_one(transaction)
    
    # Update next_date
    current = datetime.fromisoformat(recurring["next_date"].replace("Z", "+00:00"))
    if recurring["frequency"] == "daily":
        next_date = current + timedelta(days=1)
    elif recurring["frequency"] == "weekly":
        next_date = current + timedelta(weeks=1)
    elif recurring["frequency"] == "monthly":
        next_date = current.replace(month=current.month + 1) if current.month < 12 else current.replace(year=current.year + 1, month=1)
    else:  # yearly
        next_date = current.replace(year=current.year + 1)
    
    await db.recurring.update_one(
        {"id": recurring_id},
        {"$set": {"next_date": next_date.strftime("%Y-%m-%d")}}
    )
    
    return {"message": "Transaction created", "transaction_id": transaction["id"]}

# ==================== DASHBOARD / ANALYTICS ROUTES ====================

@api_router.get("/dashboard/summary")
async def get_dashboard_summary(user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
    year_start = now.replace(month=1, day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
    
    # Monthly totals
    monthly_income_pipeline = [
        {"$match": {"user_id": user["id"], "type": "income", "date": {"$gte": month_start[:10]}}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
    ]
    monthly_expense_pipeline = [
        {"$match": {"user_id": user["id"], "type": "expense", "date": {"$gte": month_start[:10]}}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
    ]
    
    # Yearly totals
    yearly_income_pipeline = [
        {"$match": {"user_id": user["id"], "type": "income", "date": {"$gte": year_start[:10]}}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
    ]
    yearly_expense_pipeline = [
        {"$match": {"user_id": user["id"], "type": "expense", "date": {"$gte": year_start[:10]}}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
    ]
    
    monthly_income = await db.transactions.aggregate(monthly_income_pipeline).to_list(1)
    monthly_expense = await db.transactions.aggregate(monthly_expense_pipeline).to_list(1)
    yearly_income = await db.transactions.aggregate(yearly_income_pipeline).to_list(1)
    yearly_expense = await db.transactions.aggregate(yearly_expense_pipeline).to_list(1)
    
    return {
        "monthly_income": monthly_income[0]["total"] if monthly_income else 0,
        "monthly_expense": monthly_expense[0]["total"] if monthly_expense else 0,
        "monthly_balance": (monthly_income[0]["total"] if monthly_income else 0) - (monthly_expense[0]["total"] if monthly_expense else 0),
        "yearly_income": yearly_income[0]["total"] if yearly_income else 0,
        "yearly_expense": yearly_expense[0]["total"] if yearly_expense else 0,
        "yearly_balance": (yearly_income[0]["total"] if yearly_income else 0) - (yearly_expense[0]["total"] if yearly_expense else 0),
    }

@api_router.get("/dashboard/expense-by-category")
async def get_expense_by_category(period: str = "monthly", user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    if period == "monthly":
        start_date = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0).strftime("%Y-%m-%d")
    else:
        start_date = now.replace(month=1, day=1, hour=0, minute=0, second=0, microsecond=0).strftime("%Y-%m-%d")
    
    pipeline = [
        {"$match": {"user_id": user["id"], "type": "expense", "date": {"$gte": start_date}}},
        {"$group": {"_id": "$category_id", "total": {"$sum": "$amount"}}}
    ]
    
    results = await db.transactions.aggregate(pipeline).to_list(100)
    categories = {c["id"]: c for c in await db.categories.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)}
    
    data = []
    for r in results:
        cat = categories.get(r["_id"])
        if cat:
            data.append({
                "category_id": r["_id"],
                "category_name": cat["name"],
                "color": cat["color"],
                "amount": r["total"]
            })
    
    return sorted(data, key=lambda x: x["amount"], reverse=True)

@api_router.get("/dashboard/monthly-trend")
async def get_monthly_trend(user: dict = Depends(get_current_user)):
    """Get income vs expense trend for last 12 months"""
    now = datetime.now(timezone.utc)
    
    months = []
    for i in range(11, -1, -1):
        month = now.month - i
        year = now.year
        while month <= 0:
            month += 12
            year -= 1
        months.append({"year": year, "month": month})
    
    result = []
    for m in months:
        start = f"{m['year']}-{m['month']:02d}-01"
        if m['month'] == 12:
            end = f"{m['year'] + 1}-01-01"
        else:
            end = f"{m['year']}-{m['month'] + 1:02d}-01"
        
        income_pipeline = [
            {"$match": {"user_id": user["id"], "type": "income", "date": {"$gte": start, "$lt": end}}},
            {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
        ]
        expense_pipeline = [
            {"$match": {"user_id": user["id"], "type": "expense", "date": {"$gte": start, "$lt": end}}},
            {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
        ]
        
        income = await db.transactions.aggregate(income_pipeline).to_list(1)
        expense = await db.transactions.aggregate(expense_pipeline).to_list(1)
        
        month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        result.append({
            "month": month_names[m["month"] - 1],
            "income": income[0]["total"] if income else 0,
            "expense": expense[0]["total"] if expense else 0
        })
    
    return result

@api_router.get("/dashboard/recent-transactions")
async def get_recent_transactions(limit: int = 10, user: dict = Depends(get_current_user)):
    transactions = await db.transactions.find(
        {"user_id": user["id"]},
        {"_id": 0}
    ).sort("date", -1).limit(limit).to_list(limit)
    
    categories = {c["id"]: c for c in await db.categories.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)}
    for tx in transactions:
        cat = categories.get(tx.get("category_id"))
        if cat:
            tx["category_name"] = cat["name"]
            tx["category_icon"] = cat["icon"]
            tx["category_color"] = cat["color"]
    
    return transactions

# ==================== REPORT / PDF GENERATION ====================

@api_router.get("/reports/pdf")
async def generate_pdf_report(
    start_date: str,
    end_date: str,
    user: dict = Depends(get_current_user)
):
    # Fetch transactions
    transactions = await db.transactions.find(
        {"user_id": user["id"], "date": {"$gte": start_date, "$lte": end_date}},
        {"_id": 0}
    ).sort("date", -1).to_list(10000)
    
    categories = {c["id"]: c for c in await db.categories.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)}
    
    # Calculate totals
    total_income = sum(t["amount"] for t in transactions if t["type"] == "income")
    total_expense = sum(t["amount"] for t in transactions if t["type"] == "expense")
    
    # Generate PDF
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, topMargin=0.5*inch, bottomMargin=0.5*inch)
    styles = getSampleStyleSheet()
    elements = []
    
    # Title
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=24,
        spaceAfter=20,
        textColor=colors.HexColor('#22c55e')
    )
    elements.append(Paragraph(f"Financial Report", title_style))
    elements.append(Paragraph(f"{start_date} to {end_date}", styles['Normal']))
    elements.append(Spacer(1, 20))
    
    # Summary
    currency = user.get("currency", "EGP")
    summary_data = [
        ["Summary", "Amount"],
        ["Total Income", f"{currency} {total_income:,.2f}"],
        ["Total Expenses", f"{currency} {total_expense:,.2f}"],
        ["Net Balance", f"{currency} {total_income - total_expense:,.2f}"]
    ]
    summary_table = Table(summary_data, colWidths=[3*inch, 2*inch])
    summary_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#22c55e')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 12),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
        ('BACKGROUND', (0, 1), (-1, -1), colors.HexColor('#f4f4f5')),
        ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#e4e4e7')),
    ]))
    elements.append(summary_table)
    elements.append(Spacer(1, 30))
    
    # Transactions table
    elements.append(Paragraph("Transaction Details", styles['Heading2']))
    elements.append(Spacer(1, 10))
    
    tx_data = [["Date", "Description", "Category", "Type", "Amount"]]
    for tx in transactions[:100]:  # Limit to 100 for PDF size
        cat = categories.get(tx.get("category_id"), {})
        tx_data.append([
            tx["date"],
            tx.get("description", "")[:30],
            cat.get("name", "N/A"),
            tx["type"].capitalize(),
            f"{currency} {tx['amount']:,.2f}"
        ])
    
    tx_table = Table(tx_data, colWidths=[1*inch, 2*inch, 1.5*inch, 0.8*inch, 1.2*inch])
    tx_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#18181b')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 10),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#e4e4e7')),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#fafafa')])
    ]))
    elements.append(tx_table)
    
    doc.build(elements)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=report_{start_date}_to_{end_date}.pdf"}
    )

# ==================== HEALTH CHECK ====================

@api_router.get("/")
async def root():
    return {"message": "Expense Tracker API", "version": "1.0.0"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
