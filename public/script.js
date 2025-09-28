class EmailLeakChecker {
    constructor() {
        this.form = document.getElementById('email-form');
        this.emailInput = document.getElementById('email-input');
        this.searchBtn = document.getElementById('search-btn');
        this.loader = document.getElementById('loader');
        this.btnText = document.querySelector('.btn-text');
        this.resultsSection = document.getElementById('results');
        
        this.init();
    }

    init() {
        this.form.addEventListener('submit', (e) => this.handleSubmit(e));
    }

    async handleSubmit(e) {
        e.preventDefault();
        
        const email = this.emailInput.value.trim();
        if (!email) return;

        this.setLoading(true);
        
        try {
            const results = await this.checkEmail(email);
            this.displayResults(email, results);
        } catch (error) {
            this.showError('An error occurred while checking your email. Please try again.');
            console.error('Error checking email:', error);
        } finally {
            this.setLoading(false);
        }
    }

    setLoading(loading) {
        this.searchBtn.disabled = loading;
        
        if (loading) {
            this.btnText.classList.add('hidden');
            this.loader.classList.remove('hidden');
        } else {
            this.btnText.classList.remove('hidden');
            this.loader.classList.add('hidden');
        }
    }

    async checkEmail(email) {
        // Call the backend API
        const response = await fetch('/api/check-email', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ email })
        });

        if (!response.ok) {
            throw new Error('Failed to check email');
        }

        return await response.json();
    }

    displayResults(email, results) {
        document.getElementById('scanned-email').textContent = email;
        
        // Show total breaches found
        const totalBreaches = results.breaches ? results.breaches.length : 0;
        document.getElementById('scan-summary').textContent = 
            `Found ${totalBreaches} data breach${totalBreaches !== 1 ? 'es' : ''} for this email address.`;

        if (totalBreaches === 0) {
            this.showNoBreaches();
        } else {
            this.showBreaches(results.breaches);
        }

        this.resultsSection.style.display = 'block';
        this.resultsSection.scrollIntoView({ behavior: 'smooth' });
    }

    showNoBreaches() {
        document.getElementById('no-breaches').style.display = 'block';
        this.hideAllCategories();
    }

    showBreaches(breaches) {
        document.getElementById('no-breaches').style.display = 'none';
        
        // Categorize breaches
        const categorized = this.categorizeBreaches(breaches);
        
        this.displayCategory('critical', categorized.critical);
        this.displayCategory('high', categorized.high);
        this.displayCategory('info', categorized.info);
    }

    categorizeBreaches(breaches) {
        const categorized = {
            critical: [],
            high: [],
            info: []
        };

        breaches.forEach(breach => {
            const riskLevel = this.calculateRiskLevel(breach);
            categorized[riskLevel].push(breach);
        });

        return categorized;
    }

    calculateRiskLevel(breach) {
        // Risk calculation logic based on data types and breach severity
        const criticalDataTypes = ['passwords', 'credit cards', 'social security numbers', 'bank accounts'];
        const highRiskDataTypes = ['phone numbers', 'addresses', 'dates of birth', 'security questions'];
        
        const dataClasses = breach.DataClasses || [];
        
        // Check for critical data types
        if (dataClasses.some(dataType => 
            criticalDataTypes.some(critical => 
                dataType.toLowerCase().includes(critical.toLowerCase())))) {
            return 'critical';
        }
        
        // Check for high risk data types
        if (dataClasses.some(dataType => 
            highRiskDataTypes.some(high => 
                dataType.toLowerCase().includes(high.toLowerCase())))) {
            return 'high';
        }
        
        // Default to info level
        return 'info';
    }

    displayCategory(level, breaches) {
        const section = document.getElementById(`${level}-section`);
        const count = document.getElementById(`${level}-count`);
        const breachesList = document.getElementById(`${level}-breaches`);

        if (breaches.length === 0) {
            section.style.display = 'none';
            return;
        }

        section.style.display = 'block';
        count.textContent = breaches.length;
        breachesList.innerHTML = breaches.map(breach => this.createBreachItem(breach)).join('');
    }

    createBreachItem(breach) {
        const breachDate = breach.BreachDate ? 
            new Date(breach.BreachDate).toLocaleDateString() : 'Unknown';
        
        const dataTypes = breach.DataClasses ? 
            breach.DataClasses.map(type => `<span class=\"data-type\">${type}</span>`).join('') :
            '<span class=\"data-type\">Unknown</span>';

        return `
            <div class="breach-item">
                <div class="breach-header">
                    <div class="breach-name">${breach.Name || 'Unknown Service'}</div>
                    <div class="breach-date">${breachDate}</div>
                </div>
                <div class="breach-description">
                    ${breach.Description || 'No description available for this data breach.'}
                </div>
                <div class="breach-data">
                    <strong>Compromised data:</strong>
                    <div style="margin-top: 0.5rem;">
                        ${dataTypes}
                    </div>
                </div>
            </div>
        `;
    }

    hideAllCategories() {
        ['critical', 'high', 'info'].forEach(level => {
            document.getElementById(`${level}-section`).style.display = 'none';
        });
    }

    showError(message) {
        // Simple error display - you can enhance this
        alert(message);
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new EmailLeakChecker();
});

// Add some utility functions for email validation
function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

// Add smooth scrolling for navigation
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth'
            });
        }
    });
});

// Add keyboard navigation support
document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target === document.getElementById('email-input')) {
        document.getElementById('search-btn').click();
    }
});