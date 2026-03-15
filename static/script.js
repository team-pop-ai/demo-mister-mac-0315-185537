class SupportCopilot {
    constructor() {
        this.currentCustomer = null;
        this.callActive = false;
        this.conversationLog = [];
        this.currentScenario = 0;
        
        this.initializeElements();
        this.bindEvents();
        this.loadSampleConversations();
    }

    initializeElements() {
        this.startCallBtn = document.getElementById('start-call-btn');
        this.callStatus = document.getElementById('call-status');
        this.customerSelect = document.getElementById('customer-select');
        this.conversationDisplay = document.getElementById('conversation-display');
        this.aiGuidance = document.getElementById('ai-guidance');
        this.simulateCustomerBtn = document.getElementById('simulate-customer');
        this.screenShareBtn = document.getElementById('screen-share-btn');
    }

    bindEvents() {
        this.startCallBtn.addEventListener('click', () => this.toggleCall());
        this.customerSelect.addEventListener('change', (e) => this.loadCustomer(e.target.value));
        this.simulateCustomerBtn.addEventListener('click', () => this.simulateCustomerMessage());
        this.screenShareBtn.addEventListener('click', () => this.simulateScreenShare());
    }

    async loadSampleConversations() {
        try {
            const response = await fetch('/conversations');
            const data = await response.json();
            this.conversations = data.conversations;
        } catch (error) {
            console.error('Failed to load conversations:', error);
            this.conversations = [
                {
                    scenario: "iPhone email not receiving",
                    customer_utterances: [
                        "Hi, I'm having trouble with my iPhone email. I'm not receiving any new emails since yesterday.",
                        "I have an iPhone 14 Pro and I use Gmail. It was working fine before.",
                        "Yes, I can send emails but nothing new is coming in."
                    ],
                    issue_type: "email_sync"
                }
            ];
        }
    }

    async loadCustomer(customerId) {
        if (!customerId) return;
        
        try {
            const response = await fetch(`/customer/${customerId}`);
            const data = await response.json();
            this.currentCustomer = data.customer;
            
            document.getElementById('customer-name').textContent = data.customer.name;
            document.getElementById('customer-phone').textContent = data.customer.phone;
            document.getElementById('customer-devices').textContent = 
                data.customer.devices.map(d => d.model).join(', ');
            document.getElementById('recent-issues').textContent = data.customer.recent_issues;
            document.getElementById('last-visit').textContent = data.last_visit;
            
        } catch (error) {
            console.error('Failed to load customer:', error);
        }
    }

    toggleCall() {
        if (this.callActive) {
            this.endCall();
        } else {
            this.startCall();
        }
    }

    startCall() {
        if (!this.currentCustomer) {
            alert('Please select a customer first');
            return;
        }

        this.callActive = true;
        this.startCallBtn.textContent = 'End Call';
        this.callStatus.textContent = 'Call Active';
        this.callStatus.className = 'active';
        
        this.simulateCustomerBtn.disabled = false;
        this.screenShareBtn.disabled = false;
        
        this.conversationDisplay.innerHTML = '<div class="transcript-entry customer-message"><strong>Customer:</strong> Hello, I need help with my iPhone...</div>';
        this.conversationLog = ["Customer: Hello, I need help with my iPhone..."];
        
        this.currentScenario = Math.floor(Math.random() * this.conversations.length);
    }

    endCall() {
        this.callActive = false;
        this.startCallBtn.textContent = 'Start Call Simulation';
        this.callStatus.textContent = 'Ready for Call';
        this.callStatus.className = '';
        
        this.simulateCustomerBtn.disabled = true;
        this.screenShareBtn.disabled = true;
        
        document.querySelectorAll('.btn-secondary').forEach(btn => btn.disabled = true);
    }

    async simulateCustomerMessage() {
        if (!this.callActive || !this.conversations[this.currentScenario]) return;
        
        const scenario = this.conversations[this.currentScenario];
        const utterances = scenario.customer_utterances;
        const utteranceIndex = Math.floor(Math.random() * utterances.length);
        const message = utterances[utteranceIndex];
        
        this.addMessage('Customer', message);
        this.conversationLog.push(`Customer: ${message}`);
        
        // Get AI guidance
        await this.analyzeConversation();
    }

    async analyzeConversation() {
        const conversation = this.conversationLog.join('\n');
        
        try {
            const response = await fetch('/analyze-call', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    conversation: conversation,
                    customer_id: this.currentCustomer.id
                })
            });
            
            const data = await response.json();
            
            if (data.error) {
                this.aiGuidance.innerHTML = `<div style="color: red;">Error: ${data.error}</div>`;
                return;
            }
            
            this.aiGuidance.innerHTML = data.guidance;
            
            if (data.urgency === 'high') {
                this.aiGuidance.className = 'guidance-urgent';
            }
            
            // Enable action buttons
            document.querySelectorAll('.btn-secondary').forEach(btn => btn.disabled = false);
            
        } catch (error) {
            console.error('Analysis failed:', error);
            this.aiGuidance.innerHTML = '<div style="color: red;">AI analysis temporarily unavailable</div>';
        }
    }

    async simulateScreenShare() {
        if (!this.callActive) return;
        
        const screenDescriptions = [
            "iPhone Settings app is open, showing Mail section",
            "Gmail app displaying 'Cannot Get Mail' error message",
            "Mail app inbox showing last email from 2 days ago",
            "iPhone showing 'No Internet Connection' but WiFi is connected"
        ];
        
        const randomDescription = screenDescriptions[Math.floor(Math.random() * screenDescriptions.length)];
        
        try {
            const response = await fetch('/analyze-screen', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    screen_description: randomDescription,
                    issue_context: this.conversationLog.join(' ')
                })
            });
            
            const data = await response.json();
            
            if (data.error) {
                this.aiGuidance.innerHTML = `<div style="color: red;">Screen analysis error: ${data.error}</div>`;
                return;
            }
            
            this.addMessage('Screen Share', `Customer is showing: ${randomDescription}`);
            this.aiGuidance.innerHTML = `<strong>Visual Guidance:</strong><br>${data.visual_guidance}`;
            
        } catch (error) {
            console.error('Screen analysis failed:', error);
            this.aiGuidance.innerHTML = '<div style="color: red;">Screen analysis temporarily unavailable</div>';
        }
    }

    addMessage(sender, message) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `transcript-entry ${sender === 'Customer' ? 'customer-message' : 'tech-message'}`;
        messageDiv.innerHTML = `<strong>${sender}:</strong> ${message}`;
        
        this.conversationDisplay.appendChild(messageDiv);
        this.conversationDisplay.scrollTop = this.conversationDisplay.scrollHeight;
    }
}

// Initialize the copilot when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new SupportCopilot();
});