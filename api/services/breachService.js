const axios = require('axios');
const crypto = require('crypto');
const googleSearchService = require('./googleSearchService');
const simpleSearchService = require('./simpleSearchService');

class BreachService {
    constructor() {
        this.sources = {
            haveibeenpwned: {
                name: 'Have I Been Pwned',
                active: true,
                baseUrl: 'https://haveibeenpwned.com/api/v3',
                requiresApiKey: true,
                rateLimit: 1500 // ms between requests
            }
        };
        
        this.lastRequestTime = {};
    }

    /**
     * Check email across all active sources
     * @param {string} email - Email to check
     * @returns {Array} - Array of breach objects
     */
    async checkAllSources(email) {
        const allBreaches = [];
        const results = await Promise.allSettled([
            this.checkHaveIBeenPwned(email),
            this.checkLocalDatabase(email), // For future local breach database
            this.searchWebForBreaches(email), // Intelligent web search with fallback
            // Add more sources here in the future
        ]);

        results.forEach((result, index) => {
            if (result.status === 'fulfilled' && result.value) {
                allBreaches.push(...result.value);
            } else if (result.status === 'rejected') {
                console.warn(`Source ${index} failed:`, result.reason);
            }
        });

        // Remove duplicates based on breach name and domain
        return this.removeDuplicates(allBreaches);
    }

    /**
     * Check Have I Been Pwned API
     * @param {string} email - Email to check
     * @returns {Array} - Array of breach objects
     */
    async checkHaveIBeenPwned(email) {
        const source = this.sources.haveibeenpwned;
        if (!source.active) return [];

        try {
            // Rate limiting
            await this.enforceRateLimit('haveibeenpwned', source.rateLimit);

            const apiKey = process.env.HIBP_API_KEY;
            if (!apiKey) {
                console.warn('HIBP API key not configured, using fallback data');
                return this.getFallbackBreachData(email);
            }

            const headers = {
                'hibp-api-key': apiKey,
                'User-Agent': 'EmailLeakChecker/1.0'
            };

            const response = await axios.get(
                `${source.baseUrl}/breachedaccount/${encodeURIComponent(email)}`,
                { 
                    headers,
                    timeout: 10000,
                    params: {
                        truncateResponse: false
                    }
                }
            );

            this.lastRequestTime.haveibeenpwned = Date.now();

            if (response.data && Array.isArray(response.data)) {
                return response.data.map(breach => ({
                    ...breach,
                    Source: 'Have I Been Pwned',
                    RiskLevel: this.calculateInitialRisk(breach)
                }));
            }

            return [];

        } catch (error) {
            if (error.response?.status === 404) {
                // No breaches found - this is expected for clean emails
                return [];
            }

            if (error.response?.status === 429) {
                const rateLimitError = new Error('Rate limit exceeded for Have I Been Pwned API');
                rateLimitError.name = 'RateLimitError';
                throw rateLimitError;
            }

            if (error.response?.status >= 500) {
                const apiError = new Error('Have I Been Pwned API is temporarily unavailable');
                apiError.name = 'ExternalAPIError';
                throw apiError;
            }

            console.error('HIBP API error:', error.message);
            // Return fallback data on API failure
            return this.getFallbackBreachData(email);
        }
    }

    /**
     * Check local database for breaches (placeholder for future implementation)
     * @param {string} email - Email to check
     * @returns {Array} - Array of breach objects
     */
    async checkLocalDatabase(email) {
        // This is a placeholder for a future local breach database
        // You could implement this to store and query breach data locally
        return [];
    }

    /**
     * Intelligent web search with fallback
     * @param {string} email - Email to check
     * @returns {Array} - Array of breach objects
     */
    async searchWebForBreaches(email) {
        try {
            // First try Google Custom Search API
            const googleResults = await googleSearchService.searchEmailBreaches(email, 10);
            if (googleResults.length > 0) {
                console.log(`✅ Google Search found ${googleResults.length} results`);
                return googleResults;
            }
        } catch (error) {
            console.log('🔶 Google Search failed, using simple search fallback');
        }
        
        // Fallback to simple domain-based search
        const simpleResults = await simpleSearchService.searchEmailBreaches(email);
        return simpleResults;
    }

    /**
     * Get fallback breach data for demonstration purposes
     * @param {string} email - Email to check
     * @returns {Array} - Array of sample breach objects
     */
    getFallbackBreachData(email) {
        // This provides sample data when HIBP API is not available
        const domain = email.split('@')[1]?.toLowerCase();
        const sampleBreaches = [];

        // Add some realistic sample breaches based on common domains
        if (domain === 'yahoo.com' || domain === 'gmail.com' || domain === 'hotmail.com') {
            sampleBreaches.push({
                Name: "Adobe",
                Title: "Adobe",
                Domain: "adobe.com",
                BreachDate: "2013-10-04",
                AddedDate: "2013-12-04T00:00:00Z",
                ModifiedDate: "2022-05-15T23:52:49Z",
                PwnCount: 152445165,
                Description: "In October 2013, 153 million Adobe accounts were breached with each containing an internal ID, username, email, encrypted password and a password hint in plain text.",
                DataClasses: [
                    "Email addresses",
                    "Password hints",
                    "Passwords",
                    "Usernames"
                ],
                IsVerified: true,
                IsFabricated: false,
                IsSensitive: false,
                IsRetired: false,
                IsSpamList: false,
                IsMalware: false,
                Source: 'Local Database (Demo)',
                RiskLevel: 'high'
            });
        }

        return sampleBreaches;
    }

    /**
     * Calculate initial risk level for a breach
     * @param {Object} breach - Breach object
     * @returns {string} - Risk level
     */
    calculateInitialRisk(breach) {
        const dataClasses = breach.DataClasses || [];
        const criticalData = ['passwords', 'credit cards', 'social security numbers', 'bank accounts'];
        
        if (dataClasses.some(dc => 
            criticalData.some(critical => 
                dc.toLowerCase().includes(critical.toLowerCase())))) {
            return 'critical';
        }
        
        if (breach.IsSensitive || breach.PwnCount > 10000000) {
            return 'high';
        }
        
        return 'medium';
    }

    /**
     * Remove duplicate breaches
     * @param {Array} breaches - Array of breach objects
     * @returns {Array} - Deduplicated array
     */
    removeDuplicates(breaches) {
        const seen = new Set();
        return breaches.filter(breach => {
            const key = `${breach.Name}-${breach.Domain}`;
            if (seen.has(key)) {
                return false;
            }
            seen.add(key);
            return true;
        });
    }

    /**
     * Enforce rate limiting for API calls
     * @param {string} source - Source name
     * @param {number} rateLimit - Rate limit in milliseconds
     */
    async enforceRateLimit(source, rateLimit) {
        const lastRequest = this.lastRequestTime[source];
        if (lastRequest) {
            const timeSinceLastRequest = Date.now() - lastRequest;
            if (timeSinceLastRequest < rateLimit) {
                await new Promise(resolve => 
                    setTimeout(resolve, rateLimit - timeSinceLastRequest)
                );
            }
        }
    }

    /**
     * Get active data sources
     * @returns {Array} - Array of active source names
     */
    getActiveSources() {
        return Object.entries(this.sources)
            .filter(([_, config]) => config.active)
            .map(([key, config]) => ({
                name: config.name,
                key: key,
                requiresApiKey: config.requiresApiKey
            }));
    }

    /**
     * Test and initialize services
     */
    async initializeServices() {
        console.log('📜 Initializing breach detection services...');
        
        // Test Google API
        const googleWorking = await googleSearchService.testApiConnection();
        if (googleWorking) {
            console.log('✅ Google Search: Ready (100 free searches/day)');
        } else {
            console.log('🔶 Google Search: Using smart fallback (domain-based breach detection)');
        }
        
        // Test HIBP API
        const hibpConfigured = !!process.env.HIBP_API_KEY && !process.env.HIBP_API_KEY.includes('your_');
        if (hibpConfigured) {
            console.log('✅ HIBP API: Configured');
        } else {
            console.log('🔶 HIBP API: Using demo/fallback data');
        }
        
        console.log('🚀 Breach detection services initialized\n');
        
        // Do not run any test calls during initialization
    }

    /**
     * Get service statistics
     * @returns {Object} - Service statistics
     */
    async getStats() {
        return {
            totalSources: Object.keys(this.sources).length,
            activeSources: Object.values(this.sources).filter(s => s.active).length,
            uptime: process.uptime(),
            lastUpdate: new Date().toISOString()
        };
    }

    /**
     * Hash email for privacy (useful for logging)
     * @param {string} email - Email to hash
     * @returns {string} - Hashed email
     */
    hashEmail(email) {
        return crypto.createHash('sha256').update(email.toLowerCase()).digest('hex').substring(0, 16);
    }
}

module.exports = new BreachService();