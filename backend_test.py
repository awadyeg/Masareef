#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime, timedelta
import uuid

class MoneyTrackerAPITester:
    def __init__(self, base_url="https://loan-manager-149.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.session.headers.update({'Content-Type': 'application/json'})
        self.tests_run = 0
        self.tests_passed = 0
        self.user_data = None
        self.test_transaction_id = None
        self.test_loan_id = None

    def log(self, message):
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")

    def run_test(self, name, method, endpoint, expected_status, data=None, cookies=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        
        self.tests_run += 1
        self.log(f"🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = self.session.get(url, cookies=cookies)
            elif method == 'POST':
                response = self.session.post(url, json=data, cookies=cookies)
            elif method == 'PUT':
                response = self.session.put(url, json=data, cookies=cookies)
            elif method == 'DELETE':
                response = self.session.delete(url, cookies=cookies)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"✅ {name} - Status: {response.status_code}")
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                self.log(f"❌ {name} - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    self.log(f"   Error: {error_detail}")
                except:
                    self.log(f"   Response: {response.text[:200]}")
                return False, {}

        except Exception as e:
            self.log(f"❌ {name} - Error: {str(e)}")
            return False, {}

    def test_auth_flow(self):
        """Test complete authentication flow"""
        self.log("\n=== TESTING AUTHENTICATION ===")
        
        # Test login with admin credentials
        login_data = {
            "email": "admin@example.com",
            "password": "admin123"
        }
        
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        if success:
            self.user_data = response
            # Store cookies for subsequent requests
            self.session.cookies.update(self.session.cookies)
            self.log(f"   Logged in as: {response.get('name', 'Unknown')}")
            return True
        return False

    def test_user_registration(self):
        """Test user registration"""
        self.log("\n=== TESTING USER REGISTRATION ===")
        
        # Generate unique email for test
        test_email = f"test_{uuid.uuid4().hex[:8]}@example.com"
        register_data = {
            "email": test_email,
            "password": "testpass123",
            "name": "Test User"
        }
        
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data=register_data
        )
        
        if success:
            self.log(f"   Registered user: {response.get('name', 'Unknown')}")
            
            # Test login with new user
            login_data = {
                "email": test_email,
                "password": "testpass123"
            }
            
            login_success, login_response = self.run_test(
                "New User Login",
                "POST",
                "auth/login",
                200,
                data=login_data
            )
            
            if login_success:
                self.user_data = login_response
                return True
        
        return False

    def test_auth_endpoints(self):
        """Test other auth endpoints"""
        self.log("\n=== TESTING AUTH ENDPOINTS ===")
        
        # Test /auth/me
        success, response = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        
        if success:
            self.log(f"   Current user: {response.get('email', 'Unknown')}")
        
        # Test refresh token
        self.run_test(
            "Refresh Token",
            "POST",
            "auth/refresh",
            200
        )
        
        return success

    def test_transaction_crud(self):
        """Test transaction CRUD operations"""
        self.log("\n=== TESTING TRANSACTIONS ===")
        
        # Create transaction
        today = datetime.now().strftime("%Y-%m-%d")
        transaction_data = {
            "type": "expense",
            "amount": 50.75,
            "category": "Dining",
            "note": "Test lunch expense",
            "date": today
        }
        
        success, response = self.run_test(
            "Create Transaction",
            "POST",
            "transactions",
            201,
            data=transaction_data
        )
        
        if success:
            self.test_transaction_id = response.get('id')
            self.log(f"   Created transaction ID: {self.test_transaction_id}")
        
        # List transactions
        success, response = self.run_test(
            "List Transactions",
            "GET",
            "transactions",
            200
        )
        
        if success:
            self.log(f"   Found {len(response)} transactions")
        
        # Update transaction
        if self.test_transaction_id:
            update_data = {
                "amount": 75.50,
                "note": "Updated test expense"
            }
            
            self.run_test(
                "Update Transaction",
                "PUT",
                f"transactions/{self.test_transaction_id}",
                200,
                data=update_data
            )
        
        # Test with month/year filter
        now = datetime.now()
        self.run_test(
            "List Transactions (Filtered)",
            "GET",
            f"transactions?month={now.month}&year={now.year}",
            200
        )
        
        return success

    def test_loan_crud(self):
        """Test loan CRUD operations"""
        self.log("\n=== TESTING LOANS ===")
        
        # Create loan
        loan_data = {
            "type": "owes_me",
            "person_name": "John Doe",
            "total_amount": 1000.00,
            "due_date": (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d"),
            "note": "Test loan"
        }
        
        success, response = self.run_test(
            "Create Loan",
            "POST",
            "loans",
            201,
            data=loan_data
        )
        
        if success:
            self.test_loan_id = response.get('id')
            self.log(f"   Created loan ID: {self.test_loan_id}")
        
        # List loans
        success, response = self.run_test(
            "List Loans",
            "GET",
            "loans",
            200
        )
        
        if success:
            self.log(f"   Found {len(response)} loans")
        
        # Get specific loan
        if self.test_loan_id:
            self.run_test(
                "Get Loan Details",
                "GET",
                f"loans/{self.test_loan_id}",
                200
            )
        
        return success

    def test_loan_payments(self):
        """Test loan payment functionality"""
        self.log("\n=== TESTING LOAN PAYMENTS ===")
        
        if not self.test_loan_id:
            self.log("❌ No test loan available for payment testing")
            return False
        
        # Add payment
        payment_data = {
            "amount": 250.00,
            "date": datetime.now().strftime("%Y-%m-%d"),
            "note": "First payment"
        }
        
        success, response = self.run_test(
            "Add Loan Payment",
            "POST",
            f"loans/{self.test_loan_id}/payments",
            201,
            data=payment_data
        )
        
        if success:
            self.log(f"   Added payment: AED {payment_data['amount']}")
        
        # Get payment history
        self.run_test(
            "Get Loan Payments",
            "GET",
            f"loans/{self.test_loan_id}/payments",
            200
        )
        
        return success

    def test_dashboard_summary(self):
        """Test dashboard summary endpoint"""
        self.log("\n=== TESTING DASHBOARD ===")
        
        success, response = self.run_test(
            "Dashboard Summary",
            "GET",
            "dashboard/summary",
            200
        )
        
        if success:
            self.log(f"   Balance: AED {response.get('balance', 0)}")
            self.log(f"   Month Income: AED {response.get('month_income', 0)}")
            self.log(f"   Month Expenses: AED {response.get('month_expenses', 0)}")
            self.log(f"   Active Loans: {response.get('active_loans_count', 0)}")
        
        return success

    def test_categories(self):
        """Test categories endpoint"""
        self.log("\n=== TESTING CATEGORIES ===")
        
        success, response = self.run_test(
            "Get Categories",
            "GET",
            "categories",
            200
        )
        
        if success:
            self.log(f"   Found {len(response)} categories")
            expected_categories = ["Dining", "Drinks", "Groceries", "Salary"]
            for cat in expected_categories:
                if cat in response:
                    self.log(f"   ✓ Category '{cat}' found")
                else:
                    self.log(f"   ❌ Category '{cat}' missing")
        
        return success

    def test_edit_delete_transaction_flow(self):
        """Test specific edit/delete transaction functionality"""
        self.log("\n=== TESTING EDIT/DELETE TRANSACTION FLOW ===")
        
        # Create a test transaction for editing
        today = datetime.now().strftime("%Y-%m-%d")
        transaction_data = {
            "type": "expense",
            "amount": 100.00,
            "category": "Dining",
            "note": "Original transaction for edit test",
            "date": today
        }
        
        success, response = self.run_test(
            "Create Transaction for Edit Test",
            "POST",
            "transactions",
            201,
            data=transaction_data
        )
        
        if not success:
            self.log("❌ Failed to create transaction for edit test")
            return False
        
        edit_transaction_id = response.get('id')
        self.log(f"   Created transaction for edit test: {edit_transaction_id}")
        
        # Test 1: Edit transaction - change amount, category, and note
        edit_data = {
            "amount": 150.75,
            "category": "Groceries", 
            "note": "Updated transaction after edit",
            "type": "income"
        }
        
        success, updated_response = self.run_test(
            "Edit Transaction (PUT)",
            "PUT",
            f"transactions/{edit_transaction_id}",
            200,
            data=edit_data
        )
        
        if success:
            self.log(f"   ✅ Transaction updated - Amount: {updated_response.get('amount')}, Category: {updated_response.get('category')}")
            self.log(f"   ✅ Type changed to: {updated_response.get('type')}, Note: {updated_response.get('note')}")
        
        # Test 2: Verify the edit by fetching the transaction
        success, transactions = self.run_test(
            "Verify Edit - List Transactions",
            "GET",
            "transactions",
            200
        )
        
        if success:
            edited_txn = next((t for t in transactions if t['id'] == edit_transaction_id), None)
            if edited_txn:
                self.log(f"   ✅ Edit verified - Amount: {edited_txn['amount']}, Category: {edited_txn['category']}")
                self.log(f"   ✅ Type: {edited_txn['type']}, Note: {edited_txn['note']}")
            else:
                self.log("   ❌ Edited transaction not found in list")
        
        # Test 3: Delete the transaction
        success, _ = self.run_test(
            "Delete Transaction",
            "DELETE",
            f"transactions/{edit_transaction_id}",
            200
        )
        
        if success:
            self.log(f"   ✅ Transaction {edit_transaction_id} deleted successfully")
        
        # Test 4: Verify deletion by trying to fetch the transaction
        success, transactions_after_delete = self.run_test(
            "Verify Delete - List Transactions",
            "GET",
            "transactions",
            200
        )
        
        if success:
            deleted_txn = next((t for t in transactions_after_delete if t['id'] == edit_transaction_id), None)
            if deleted_txn is None:
                self.log(f"   ✅ Delete verified - Transaction {edit_transaction_id} no longer exists")
            else:
                self.log(f"   ❌ Delete failed - Transaction {edit_transaction_id} still exists")
        
        return success

    def test_cleanup(self):
        """Clean up test data"""
        self.log("\n=== CLEANUP ===")
        
        # Delete test transaction
        if self.test_transaction_id:
            self.run_test(
                "Delete Transaction",
                "DELETE",
                f"transactions/{self.test_transaction_id}",
                200
            )
        
        # Delete test loan
        if self.test_loan_id:
            self.run_test(
                "Delete Loan",
                "DELETE",
                f"loans/{self.test_loan_id}",
                200
            )
        
        # Logout
        self.run_test(
            "Logout",
            "POST",
            "auth/logout",
            200
        )

    def run_all_tests(self):
        """Run all API tests"""
        self.log("🚀 Starting Money Tracker API Tests")
        self.log(f"Backend URL: {self.base_url}")
        
        # Test authentication first
        if not self.test_auth_flow():
            self.log("❌ Authentication failed - stopping tests")
            return False
        
        # Test user registration
        self.test_user_registration()
        
        # Re-login as admin for other tests
        self.test_auth_flow()
        
        # Test other endpoints
        self.test_auth_endpoints()
        self.test_transaction_crud()
        self.test_edit_delete_transaction_flow()  # New specific test for edit/delete
        self.test_loan_crud()
        self.test_loan_payments()
        self.test_dashboard_summary()
        self.test_categories()
        
        # Cleanup
        self.test_cleanup()
        
        # Print results
        self.log(f"\n📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        self.log(f"Success Rate: {success_rate:.1f}%")
        
        return self.tests_passed == self.tests_run

def main():
    tester = MoneyTrackerAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())