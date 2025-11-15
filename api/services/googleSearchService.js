const axios = require('axios');

class GoogleSearchService {
    constructor() {
        this.apiKey = process.env.GOOGLE_CUSTOM_SEARCH_API_KEY;
        this.searchEngineId = process.env.GOOGLE_CUSTOM_SEARCH_ENGINE_ID;
        this.baseUrl = 'https://www.googleapis.com/customsearch/v1';
        this.lastRequestTime = 0;
        this.rateLimit = 1000; // 1 second between requests for free tier
    }

    /**
     * Search for email breach mentions using Google
     * @param {string} email - Email to search for
     * @param {number} maxResults - Maximum results to return
     * @returns {Array} - Array of potential breach mentions
     */
    async searchEmailBreaches(email, maxResults = 10) {
        if (!this.apiKey || !this.searchEngineId) {
            console.log('Google Search API not configured, skipping web search');
            return [];
        }

        if (this.apiKey.includes('PUT_YOUR') || this.searchEngineId.includes('PUT_YOUR')) {
            console.log('Google Search API keys are still placeholders, skipping web search');
            return [];
        }

        console.log('🔍 Starting Google Search for breach mentions...');

        try {
            await this.enforceRateLimit();

            const domain = email.split('@')[1];
            const username = email.split('@')[0];

            // Simplified search queries that are more likely to work
            const queries = [
                `${domain} data breach`,
                `${email} leak`
            ];

            const allResults = [];

            for (const query of queries.slice(0, 1)) { // Start with just 1 query to test
                console.log(`🔍 Searching: "${query}"`);
                const results = await this.performSearch(query, 5);
                console.log(`✅ Found ${results.length} search results`);
                allResults.push(...results);
            }

            const processedResults = this.processSearchResults(allResults, email);
            console.log(`📊 Processed into ${processedResults.length} potential breach mentions`);
            return processedResults;

        } catch (error) {
            console.error('Google Search API error details:', {
                message: error.message,
                status: error.response?.status,
                statusText: error.response?.statusText,
                data: error.response?.data,
                config: {
                    url: error.config?.url,
                    params: error.config?.params
                }
            });
            return [];
        }
    }

    /**
     * Perform a single Google search
     * @param {string} query - Search query
     * @param {number} num - Number of results
     * @returns {Array} - Search results
     */
    async performSearch(query, num = 5) {
        const params = {
            key: this.apiKey,
            cx: this.searchEngineId,
            q: query,
            num: Math.min(num, 10), // Google API limit
            safe: 'active'
        };

        try {
            const response = await axios.get(this.baseUrl, { 
                params,
                timeout: 10000 
            });
            
            this.lastRequestTime = Date.now();
            
            return response.data.items || [];
        } catch (error) {
            if (error.response?.status === 429) {
                throw new Error('Google API rate limit exceeded');
            }
            throw error;
        }
    }

    /**
     * Process search results to extract potential breach information
     * @param {Array} searchResults - Raw Google search results
     * @param {string} email - Original email
     * @returns {Array} - Processed breach mentions
     */
    processSearchResults(searchResults, email) {
        const breaches = [];
        const seenTitles = new Set();

        for (const result of searchResults) {
            if (seenTitles.has(result.title)) continue;
            seenTitles.add(result.title);

            const breachMention = this.extractBreachInfo(result, email);
            if (breachMention) {
                breaches.push(breachMention);
            }
        }

        return breaches.slice(0, 10); // Limit results
    }

    /**
     * Extract breach information from search result
     * @param {Object} result - Google search result
     * @param {string} email - Original email
     * @returns {Object|null} - Breach information or null
     */
    extractBreachInfo(result, email) {
        const title = result.title || '';
        const snippet = result.snippet || '';
        const link = result.link || '';

        // Look for breach indicators in title and snippet (more lenient)
        const breachKeywords = ['breach', 'leak', 'hacked', 'database', 'dump', 'exposed', 'compromised', 'data', 'security', 'incident'];
        const hasBreachKeyword = breachKeywords.some(keyword => 
            title.toLowerCase().includes(keyword) || snippet.toLowerCase().includes(keyword)
        );

        // Be more lenient - if we're searching for breaches, assume results are relevant
        if (!hasBreachKeyword && !title.toLowerCase().includes(email.split('@')[1])) return null;

        // Extract potential platform name
        let platformName = this.extractPlatformName(title, link);
        
        // Determine severity based on content
        const severity = this.determineSeverity(title, snippet);

        return {
            Name: platformName,
            Title: title,
            Domain: new URL(link).hostname,
            BreachDate: this.extractDate(snippet) || "Unknown",
            AddedDate: new Date().toISOString(),
            Description: snippet.substring(0, 200) + '...',
            DataClasses: this.extractDataTypes(title, snippet),
            IsVerified: false, // Web search results are not verified
            IsFabricated: false,
            IsSensitive: severity === 'critical',
            IsRetired: false,
            IsSpamList: false,
            IsMalware: false,
            Source: 'Google Search',
            RiskLevel: severity,
            SourceUrl: link,
            SearchRelevance: this.calculateRelevance(result, email)
        };
    }

    /**
     * Extract platform name from title or URL
     * @param {string} title - Result title
     * @param {string} url - Result URL
     * @returns {string} - Platform name
     */
    extractPlatformName(title, url) {
        // Try to extract from title first
        const titleMatch = title.match(/^([^-:|]+)/);
        if (titleMatch) {
            const candidate = titleMatch[1].trim();
            if (candidate.length > 3 && candidate.length < 30) {
                return candidate;
            }
        }

        // Extract from domain
        try {
            const domain = new URL(url).hostname;
            return domain.replace('www.', '').split('.')[0];
        } catch {
            return 'Unknown Platform';
        }
    }

    /**
     * Determine breach severity
     * @param {string} title - Result title
     * @param {string} snippet - Result snippet
     * @returns {string} - Severity level
     */
    determineSeverity(title, snippet) {
        const text = (title + ' ' + snippet).toLowerCase();
        
        if (text.includes('password') || text.includes('financial') || text.includes('credit card')) {
            return 'critical';
        }
        
        if (text.includes('personal') || text.includes('phone') || text.includes('address')) {
            return 'high';
        }
        
        return 'medium';
    }

    /**
     * Extract data types from text
     * @param {string} title - Result title
     * @param {string} snippet - Result snippet
     * @returns {Array} - Data types
     */
    extractDataTypes(title, snippet) {
        const text = (title + ' ' + snippet).toLowerCase();
        const dataTypes = [];

        if (text.includes('email')) dataTypes.push('Email addresses');
        if (text.includes('password')) dataTypes.push('Passwords');
        if (text.includes('username')) dataTypes.push('Usernames');
        if (text.includes('phone')) dataTypes.push('Phone numbers');
        if (text.includes('address')) dataTypes.push('Physical addresses');
        if (text.includes('name')) dataTypes.push('Names');

        return dataTypes.length > 0 ? dataTypes : ['Email addresses'];
    }

    /**
     * Extract date from snippet
     * @param {string} snippet - Result snippet
     * @returns {string|null} - Extracted date or null
     */
    extractDate(snippet) {
        // Simple date extraction - could be improved
        const datePattern = /\b\d{4}[-\/]\d{1,2}[-\/]\d{1,2}\b|\b\d{1,2}[-\/]\d{1,2}[-\/]\d{4}\b/;
        const match = snippet.match(datePattern);
        return match ? match[0] : null;
    }

    /**
     * Calculate search relevance score
     * @param {Object} result - Search result
     * @param {string} email - Original email
     * @returns {number} - Relevance score
     */
    calculateRelevance(result, email) {
        const title = (result.title || '').toLowerCase();
        const snippet = (result.snippet || '').toLowerCase();
        
        let score = 0;
        
        if (title.includes(email.toLowerCase())) score += 10;
        if (snippet.includes(email.toLowerCase())) score += 5;
        if (title.includes(email.split('@')[1])) score += 3;
        if (title.includes('breach') || title.includes('leak')) score += 2;
        
        return score;
    }

    /**
     * Test Google API configuration
     * @returns {Promise<boolean>} - Whether the API is working
     */
    async testApiConnection() {
        if (!this.apiKey || !this.searchEngineId) {
            return false;
        }

        if (this.apiKey.includes('PUT_YOUR') || this.searchEngineId.includes('PUT_YOUR')) {
            return false;
        }

        try {
            console.log('🧪 Testing Google API connection...');
            const results = await this.performSearch('test', 1);
            console.log('✅ Google API connection successful');
            return results.length >= 0; // Even 0 results means API is working
        } catch (error) {
            console.error('❌ Google API test failed:', error.message);
            return false;
        }
    }

    /**
     * Enforce rate limiting
     */
    async enforceRateLimit() {
        const timeSinceLastRequest = Date.now() - this.lastRequestTime;
        if (timeSinceLastRequest < this.rateLimit) {
            await new Promise(resolve => 
                setTimeout(resolve, this.rateLimit - timeSinceLastRequest)
            );
        }
    }
}

module.exports = new GoogleSearchService();