class EmailLeakChecker {
    constructor() {
        this.form = document.getElementById('main-form');
        this.emailInput = document.getElementById('email-input');
        this.phoneInput = document.getElementById('phone-input');
        this.countrySelect = document.getElementById('country-select');
        this.searchBtn = document.getElementById('search-btn');
        this.loader = document.getElementById('loader');
        this.btnText = document.querySelector('.btn-text');
        this.resultsSection = document.getElementById('results');
        this.visualizationSection = document.getElementById('visualization-section');
        
        this.currentType = 'email';
        this.lastResults = null;
        
        this.init();
    }

    init() {
        this.form.addEventListener('submit', (e) => this.handleSubmit(e));
        
        // Handle type switching
        document.getElementById('email-type-btn').addEventListener('click', () => this.switchType('email'));
        document.getElementById('phone-type-btn').addEventListener('click', () => this.switchType('phone'));
        
        // Handle visualization toggle
        const toggleVizBtn = document.getElementById('toggle-viz-btn');
        if (toggleVizBtn) {
            toggleVizBtn.addEventListener('click', () => this.toggleVisualization());
        }
        
        // Initialize Mermaid
        if (typeof mermaid !== 'undefined') {
            mermaid.initialize({ startOnLoad: true });
        }
    }

    switchType(type) {
        this.currentType = type;
        
        // Update button states
        document.querySelectorAll('.type-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.getElementById(`${type}-type-btn`).classList.add('active');
        
        // Show/hide inputs
        if (type === 'email') {
            this.emailInput.style.display = 'block';
            this.phoneInput.style.display = 'none';
            this.countrySelect.style.display = 'none';
            this.emailInput.required = true;
            this.phoneInput.required = false;
            this.btnText.textContent = 'Check Email';
        } else {
            this.emailInput.style.display = 'none';
            this.phoneInput.style.display = 'block';
            this.countrySelect.style.display = 'block';
            this.emailInput.required = false;
            this.phoneInput.required = true;
            this.btnText.textContent = 'Check Phone';
        }
    }

    async handleSubmit(e) {
        e.preventDefault();
        
        let inputValue, results;
        
        if (this.currentType === 'email') {
            inputValue = this.emailInput.value.trim();
            if (!inputValue) return;
            
            this.setLoading(true);
            try {
                results = await this.checkEmail(inputValue);
                this.displayResults(inputValue, results, 'email');
            } catch (error) {
                this.showError('An error occurred while checking your email. Please try again.');
                console.error('Error checking email:', error);
            }
        } else {
            inputValue = this.phoneInput.value.trim();
            const country = this.countrySelect.value;
            if (!inputValue) return;
            
            this.setLoading(true);
            try {
                results = await this.checkPhone(inputValue, country);
                this.displayResults(inputValue, results, 'phone');
            } catch (error) {
                this.showError('An error occurred while checking your phone number. Please try again.');
                console.error('Error checking phone:', error);
            }
        }
        
        this.setLoading(false);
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

    async checkPhone(phone, country = 'US') {
        // Call the backend API for phone checking
        const response = await fetch('/api/check-phone', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ phone, country })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to check phone number');
        }

        return await response.json();
    }

    displayResults(identifier, results, type) {
        this.lastResults = { identifier, results, type };
        
        const identifierDisplay = type === 'email' ? 
            (results.email || identifier) : 
            (results.phone || identifier);
            
        document.getElementById('scanned-email').textContent = identifierDisplay;
        
        // Show total breaches found
        const totalBreaches = results.breaches ? results.breaches.length : 0;
        const identifierType = type === 'email' ? 'email address' : 'phone number';
        document.getElementById('scan-summary').textContent = 
            `Found ${totalBreaches} data breach${totalBreaches !== 1 ? 'es' : ''} for this ${identifierType}.`;

        if (totalBreaches === 0) {
            this.showNoBreaches();
            this.visualizationSection.style.display = 'none';
        } else {
            this.showBreaches(results.breaches);
            this.showVisualizationOption();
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

    showVisualizationOption() {
        this.visualizationSection.style.display = 'block';
    }

    toggleVisualization() {
        const vizContent = document.getElementById('viz-content');
        const toggleBtn = document.getElementById('toggle-viz-btn');
        
        if (vizContent.style.display === 'none' || vizContent.style.display === '') {
            this.generateVisualization();
            vizContent.style.display = 'block';
            toggleBtn.textContent = 'Hide Visualization';
        } else {
            vizContent.style.display = 'none';
            toggleBtn.textContent = 'Show Visualization';
        }
    }

    async generateVisualization() {
        if (!this.lastResults) return;
        
        try {
            const { identifier, results, type } = this.lastResults;
            
            // Show loading indicator
            this.showVisualizationLoading(true);
            
            // Categorize the breaches first
            const categorized = this.categorizeBreaches(results.breaches || []);
            
            // Call visualization API
            const vizResponse = await fetch('/api/visualize', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    breachData: {
                        breaches: results.breaches || [],
                        categorized: categorized,
                        totalBreaches: (results.breaches || []).length
                    },
                    identifier,
                    type
                })
            });
            
            if (vizResponse.ok) {
                const vizData = await vizResponse.json();
                
                // Check if this is demo data and show notification
                if (vizData.metadata?.dataSource === 'demo') {
                    this.showDemoNotification();
                }
                
                // Render visualizations
                await this.renderMermaidDiagram(vizData.visualizations.flowchart);
                await this.renderRiskChart(vizData.visualizations.riskChart);
                
                // Hide loading indicator
                this.showVisualizationLoading(false);
                
                console.log('Visualization generated successfully', vizData.metadata);
            } else {
                throw new Error(`Visualization API error: ${vizResponse.status}`);
            }
        } catch (error) {
            console.error('Visualization error:', error);
            this.showVisualizationError(error.message);
            this.showVisualizationLoading(false);
        }
    }

    async renderMermaidDiagram(flowchartData) {
        const mermaidDiv = document.getElementById('mermaid-diagram');
        
        // Safety check for DOM element
        if (!mermaidDiv) {
            console.error('Mermaid diagram element not found');
            return;
        }
        
        if (!flowchartData || !flowchartData.mermaidCode) {
            mermaidDiv.innerHTML = '<div class="viz-error">🔍 No flowchart data available</div>';
            return;
        }
        
        // Performance check - if diagram is too complex, show simplified message
        const complexity = flowchartData.metadata?.complexity || 'simple';
        const nodeCount = flowchartData.metadata?.nodes || 0;
        
        if (complexity === 'complex' || nodeCount > 30) {
            mermaidDiv.innerHTML = `
                <div class="viz-performance-notice">
                    <div class="performance-icon">⚡</div>
                    <div class="performance-text">
                        <strong>Complex Diagram Simplified</strong><br>
                        Found ${flowchartData.summary?.totalBreaches || 0} breaches across ${nodeCount} data points.<br>
                        Diagram has been optimized for better performance.
                    </div>
                </div>
            `;
            return;
        }
        
        try {
            if (typeof mermaid !== 'undefined') {
                // Clear previous content
                mermaidDiv.innerHTML = '';
                
                // Initialize mermaid with performance optimizations
                mermaid.initialize({ 
                    startOnLoad: false,  // Changed to false for better control
                    theme: 'default',
                    securityLevel: 'loose',
                    maxTextSize: 50000,
                    maxEdges: 200
                });
                
                // Show loading indicator for slower renders
                mermaidDiv.innerHTML = '<div class="viz-loading">🔄 Rendering diagram...</div>';
                
                // Add timeout to prevent indefinite loading
                const renderTimeout = setTimeout(() => {
                    mermaidDiv.innerHTML = '<div class="viz-error">⏱️ Diagram rendering timed out - data may be too complex</div>';
                }, 10000); // 10 second timeout
                
                // Create a unique ID for this diagram
                const diagramId = 'mermaid-' + Date.now();
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = `<pre class="mermaid" id="${diagramId}">${flowchartData.mermaidCode}</pre>`;
                
                // Render the diagram
                const { svg } = await mermaid.render(diagramId, flowchartData.mermaidCode);
                
                clearTimeout(renderTimeout);
                mermaidDiv.innerHTML = svg;
                
                console.log('Mermaid diagram rendered successfully with', nodeCount, 'nodes');
            } else {
                mermaidDiv.innerHTML = '<div class="viz-error">⚠️ Mermaid library not loaded</div>';
            }
        } catch (error) {
            console.error('Mermaid rendering error:', error);
            // Try to provide a text-based fallback
            const fallbackContent = this.generateTextBasedFlowchart(flowchartData);
            mermaidDiv.innerHTML = `
                <div class="viz-fallback">
                    <div class="fallback-header">⚡ Simplified View</div>
                    <div class="fallback-content">${fallbackContent}</div>
                    <div class="fallback-note">Diagram rendering failed - showing text summary</div>
                </div>
            `;
        }
    }

    async renderRiskChart(riskChartData) {
        const chartContainer = document.getElementById('risk-chart-container');
        let ctx = document.getElementById('risk-chart');
        
        // Safety checks
        if (!chartContainer) {
            console.error('Risk chart container element not found');
            return;
        }
        
        if (!ctx) {
            // Try to create canvas element if it doesn't exist
            const canvas = document.createElement('canvas');
            canvas.id = 'risk-chart';
            canvas.width = 400;
            canvas.height = 200;
            chartContainer.appendChild(canvas);
            const newCtx = document.getElementById('risk-chart');
            if (!newCtx) {
                chartContainer.innerHTML = '<div class="viz-error">❌ Unable to create canvas element</div>';
                return;
            }
            ctx = newCtx;
        }
        
        if (!riskChartData || !riskChartData.pieChart || riskChartData.pieChart.length === 0) {
            chartContainer.innerHTML = '<div class="viz-error">📊 No risk distribution data available</div>';
            return;
        }
        
        try {
            if (typeof Chart !== 'undefined') {
                // Destroy existing chart if it exists
                if (this.riskChart) {
                    this.riskChart.destroy();
                    this.riskChart = null;
                }
                
                // Clear the canvas safely
                const canvasContext = ctx.getContext('2d');
                canvasContext.clearRect(0, 0, ctx.width, ctx.height);
                
                // Create new chart
                this.riskChart = new Chart(canvasContext, {
                    type: 'doughnut',
                    data: {
                        labels: riskChartData.pieChart.map(item => item.label),
                        datasets: [{
                            data: riskChartData.pieChart.map(item => item.value),
                            backgroundColor: riskChartData.pieChart.map(item => item.color),
                            borderWidth: 2,
                            borderColor: '#ffffff'
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: {
                                    padding: 20,
                                    usePointStyle: true
                                }
                            },
                            title: {
                                display: true,
                                text: 'Risk Level Distribution',
                                font: {
                                    size: 16,
                                    weight: 'bold'
                                }
                            },
                            tooltip: {
                                callbacks: {
                                    label: function(context) {
                                        const label = context.label || '';
                                        const value = context.parsed;
                                        const total = context.dataset.data.reduce((sum, val) => sum + val, 0);
                                        const percentage = ((value / total) * 100).toFixed(1);
                                        return `${label}: ${value} (${percentage}%)`;
                                    }
                                }
                            }
                        }
                    }
                });
                
                console.log('Risk chart rendered successfully');
            } else {
                chartContainer.innerHTML = '<div class="viz-error">⚠️ Chart.js library not loaded</div>';
            }
        } catch (error) {
            console.error('Chart rendering error:', error);
            if (chartContainer) {
                chartContainer.innerHTML = '<div class="viz-error">❌ Error rendering risk chart</div>';
            }
        }
    }

    showVisualizationLoading(show) {
        const containers = ['mermaid-container', 'risk-chart-container'];
        containers.forEach(containerId => {
            const container = document.getElementById(containerId);
            if (container) {
                if (show) {
                    container.innerHTML = '<div class="viz-loading">🔄 Generating visualization...</div>';
                } else {
                    // Loading will be replaced by actual content
                }
            }
        });
    }

    showVisualizationError(message) {
        const mermaidDiv = document.getElementById('mermaid-diagram');
        const chartContainer = document.getElementById('risk-chart-container');
        
        const errorHtml = `<div class="viz-error">❌ ${message}</div>`;
        
        if (mermaidDiv) {
            mermaidDiv.innerHTML = errorHtml;
        } else {
            console.warn('Mermaid diagram element not found for error display');
        }
        
        if (chartContainer) {
            chartContainer.innerHTML = errorHtml;
        } else {
            console.warn('Chart container element not found for error display');
        }
    }

    showDemoNotification() {
        const vizSection = document.getElementById('visualization-section');
        if (vizSection) {
            // Add demo notification if it doesn't exist
            let notification = document.getElementById('demo-notification');
            if (!notification) {
                notification = document.createElement('div');
                notification.id = 'demo-notification';
                notification.className = 'demo-notification';
                notification.innerHTML = `
                    <div class="demo-badge">📊 DEMO</div>
                    <span>No actual breaches found - showing demonstration visualization</span>
                `;
                vizSection.insertBefore(notification, vizSection.firstChild.nextSibling);
            }
        }
    }

    generateTextBasedFlowchart(flowchartData) {
        if (!flowchartData || !flowchartData.summary) {
            return 'No breach data available for visualization.';
        }
        
        const { summary } = flowchartData;
        const { identifier, type, totalBreaches, riskBreakdown } = summary;
        
        let content = `<div class="text-flowchart">`;
        content += `<div class="text-node root">📱 ${identifier} (${type.toUpperCase()})</div>`;
        
        if (totalBreaches === 0) {
            content += `<div class="text-connection">↓</div>`;
            content += `<div class="text-node safe">✅ No Breaches Found</div>`;
        } else {
            if (riskBreakdown.critical > 0) {
                content += `<div class="text-connection">↓</div>`;
                content += `<div class="text-node critical">🚨 ${riskBreakdown.critical} Critical Risk</div>`;
            }
            if (riskBreakdown.high > 0) {
                content += `<div class="text-connection">↓</div>`;
                content += `<div class="text-node high">⚠️ ${riskBreakdown.high} High Risk</div>`;
            }
            if (riskBreakdown.medium > 0) {
                content += `<div class="text-connection">↓</div>`;
                content += `<div class="text-node medium">🔶 ${riskBreakdown.medium} Medium Risk</div>`;
            }
            if (riskBreakdown.info > 0) {
                content += `<div class="text-connection">↓</div>`;
                content += `<div class="text-node info">ℹ️ ${riskBreakdown.info} Info Risk</div>`;
            }
        }
        
        content += `</div>`;
        return content;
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