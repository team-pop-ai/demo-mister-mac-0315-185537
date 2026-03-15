import os
import json
from typing import Dict, List, Optional
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
import anthropic
import uvicorn

app = FastAPI(title="Mister Mac Support Copilot")
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

# Load mock data with fallback
def load_json(path: str, default=None):
    try:
        with open(path, 'r') as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return default if default is not None else []

customers = load_json("data/customers.json", [])
conversations = load_json("data/conversations.json", [])
apple_docs = load_json("data/apple_docs.json", [])
appointments = load_json("data/appointments.json", [])

@app.get("/", response_class=HTMLResponse)
async def dashboard(request: Request):
    return templates.TemplateResponse("dashboard.html", {
        "request": request,
        "customers": customers[:5],
        "conversations": conversations[:3]
    })

@app.post("/analyze-call")
async def analyze_call(body: dict):
    conversation_text = body.get("conversation", "")
    customer_id = body.get("customer_id", "")
    
    if not conversation_text.strip():
        return {"error": "No conversation provided"}
    
    # Get customer context
    customer = next((c for c in customers if c["id"] == customer_id), None)
    customer_context = ""
    if customer:
        customer_context = f"Customer: {customer['name']}, Devices: {', '.join([d['model'] for d in customer['devices']])}, Recent issues: {customer['recent_issues']}"
    
    try:
        client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
        message = client.messages.create(
            model=os.environ.get("ANTHROPIC_MODEL", "claude-3-haiku-20240307"),
            max_tokens=1500,
            system=f"""You are an expert Apple technical support supervisor providing real-time guidance to junior technicians during live customer calls.

Analyze the conversation and provide:
1. Issue identification and severity level
2. Step-by-step troubleshooting guidance
3. Specific questions the technician should ask
4. When to escalate (mark as ESCALATE if needed)

Customer Context: {customer_context}

Focus on iPhone email issues, SMTP settings, app passwords, iOS updates, and Apple Mail bugs. Be concise and actionable.""",
            messages=[{"role": "user", "content": f"Live conversation: {conversation_text}"}]
        )
        
        guidance = message.content[0].text
        
        # Determine urgency based on keywords
        urgency = "high" if any(word in conversation_text.lower() for word in ["urgent", "emergency", "business", "important email"]) else "medium"
        
        return {
            "guidance": guidance,
            "urgency": urgency,
            "timestamp": "now"
        }
        
    except Exception as e:
        return {"error": f"AI analysis failed: {str(e)}"}

@app.post("/analyze-screen")
async def analyze_screen(body: dict):
    screen_description = body.get("screen_description", "")
    issue_context = body.get("issue_context", "")
    
    if not screen_description.strip():
        return {"error": "No screen description provided"}
    
    try:
        client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
        message = client.messages.create(
            model=os.environ.get("ANTHROPIC_MODEL", "claude-3-haiku-20240307"),
            max_tokens=1500,
            system="""You are analyzing what a customer is showing on their iPhone screen during a support call. Provide specific visual troubleshooting steps for the technician to guide the customer.

Focus on:
- Mail app settings navigation
- SMTP configuration screens
- iOS Settings paths
- Visual indicators of problems
- Step-by-step screen instructions""",
            messages=[{"role": "user", "content": f"Customer is showing: {screen_description}\nIssue context: {issue_context}"}]
        )
        
        return {
            "visual_guidance": message.content[0].text,
            "next_screens": ["Settings > Mail", "Settings > Passwords", "Mail > Accounts"]
        }
        
    except Exception as e:
        return {"error": f"Screen analysis failed: {str(e)}"}

@app.get("/customer/{customer_id}")
async def get_customer(customer_id: str):
    customer = next((c for c in customers if c["id"] == customer_id), None)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    # Get related appointments
    customer_appointments = [a for a in appointments if a["customer_id"] == customer_id]
    
    return {
        "customer": customer,
        "upcoming_appointments": customer_appointments,
        "total_tickets": len(customer.get("history", [])),
        "last_visit": customer.get("last_visit", "Never")
    }

@app.get("/conversations")
async def get_sample_conversations():
    return {"conversations": conversations}

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)