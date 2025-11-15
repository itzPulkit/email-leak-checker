const breachService = require('../services/breachService');
const riskCategorizationService = require('../services/riskCategorizationService');
const piiDetectionService = require('../services/piiDetectionService');

class EmailController {
    /**
     * Check email for data breaches
     * @param {Object} req - Express request object
     * @param {Object} res - Express response object
     */
    async checkEmail(req, res) {
        try {
            const { email } = req.body;

            // Validate email input
            if (!email) {
                return res.status(400).json({
                    error: 'Email address is required'
                });
            }

            // Use PII detection service for email validation
            const emailValidation = piiDetectionService.validateEmail(email);
            if (!emailValidation.isValid) {
                return res.status(400).json({
                    error: emailValidation.error || 'Please provide a valid email address'
                });
            }

            console.log(`🔍 Checking email: ${email.substring(0, 3)}***@${email.split('@')[1]}`);

            // Check for breaches using multiple sources
            const breaches = await breachService.checkAllSources(email);
            
            // Categorize the risk level of each breach
            const categorizedBreaches = await riskCategorizationService.categorizeBreaches(breaches);

            // Generate PII analysis report
            const piiReport = await piiDetectionService.generatePIIReport(email, 'email');

            // Prepare response
            const response = {
                email: emailValidation.normalized.substring(0, 3) + '***@' + emailValidation.domain,
                emailValidation: {
                    domain: emailValidation.domain,
                    isDisposable: emailValidation.isDisposable,
                    riskLevel: emailValidation.riskLevel
                },
                totalBreaches: breaches.length,
                breaches: breaches,
                categorized: categorizedBreaches,
                piiAnalysis: piiReport,
                timestamp: new Date().toISOString(),
                sources: breachService.getActiveSources()
            };

            console.log(`✅ Found ${breaches.length} breach(es) for email`);

            res.json(response);

        } catch (error) {
            console.error('Error in checkEmail:', error);

            // Handle specific error types
            if (error.name === 'ValidationError') {
                return res.status(400).json({
                    error: 'Invalid input data',
                    details: error.message
                });
            }

            if (error.name === 'RateLimitError') {
                return res.status(429).json({
                    error: 'Rate limit exceeded for external API',
                    message: 'Please try again later'
                });
            }

            if (error.name === 'ExternalAPIError') {
                return res.status(503).json({
                    error: 'External service temporarily unavailable',
                    message: 'Our data providers are currently experiencing issues. Please try again later.'
                });
            }

            // Generic error response
            res.status(500).json({
                error: 'Internal server error',
                message: 'An unexpected error occurred while checking your email'
            });
        }
    }

    /**
     * Get available breach sources
     * @param {Object} req - Express request object
     * @param {Object} res - Express response object
     */
    async getSources(req, res) {
        try {
            const sources = breachService.getActiveSources();
            res.json({
                sources,
                lastUpdated: new Date().toISOString()
            });
        } catch (error) {
            console.error('Error getting sources:', error);
            res.status(500).json({
                error: 'Failed to retrieve data sources'
            });
        }
    }

    /**
     * Get statistics about breach data
     * @param {Object} req - Express request object
     * @param {Object} res - Express response object
     */
    async getStats(req, res) {
        try {
            const stats = await breachService.getStats();
            res.json(stats);
        } catch (error) {
            console.error('Error getting stats:', error);
            res.status(500).json({
                error: 'Failed to retrieve statistics'
            });
        }
    }
}

/**
 * Validate email format
 * @param {string} email - Email to validate
 * @returns {boolean} - Whether email is valid
 */
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email) && email.length <= 254; // RFC 5321 limit
}

/**
 * Sanitize email input
 * @param {string} email - Email to sanitize
 * @returns {string} - Sanitized email
 */
function sanitizeEmail(email) {
    return email.toLowerCase().trim();
}

module.exports = new EmailController();