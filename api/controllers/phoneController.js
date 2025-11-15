const breachService = require('../services/breachService');
const phoneBreachService = require('../services/phoneBreachService');
const riskCategorizationService = require('../services/riskCategorizationService');
const piiDetectionService = require('../services/piiDetectionService');

class PhoneController {
    /**
     * Check phone number for data breaches
     * @param {Object} req - Express request object
     * @param {Object} res - Express response object
     */
    async checkPhone(req, res) {
        try {
            const { phone, country = 'US' } = req.body;

            // Validate phone input
            if (!phone || typeof phone !== 'string') {
                return res.status(400).json({
                    error: 'Phone number is required and must be a string'
                });
            }

            // Safety check for phone length
            if (phone.length < 5 || phone.length > 20) {
                return res.status(400).json({
                    error: 'Phone number must be between 5 and 20 characters'
                });
            }

            console.log(`🔍 Checking phone: ${phone.substring(0, 3)}***${phone.slice(-2)}`);

            // Validate and normalize phone number
            const phoneValidation = piiDetectionService.validatePhone(phone, country);
            
            if (!phoneValidation.isValid) {
                return res.status(400).json({
                    error: phoneValidation.error,
                    suggestions: [
                        'Include country code for international numbers',
                        'Ensure phone number has correct number of digits',
                        'Remove any invalid characters'
                    ]
                });
            }

            // Check for breaches using the normalized phone number
            const breaches = await phoneBreachService.checkPhoneBreaches(phoneValidation.e164);
            
            // Categorize the risk level of each breach
            const categorizedBreaches = await riskCategorizationService.categorizeBreaches(breaches);

            // Generate PII analysis report
            const piiReport = await piiDetectionService.generatePIIReport(phone, 'phone');

            // Prepare response
            const response = {
                phone: phoneValidation.normalized.replace(/\d(?=\d{4})/g, '*'), // Mask phone in response
                originalInput: phone.substring(0, 3) + '***' + phone.slice(-2),
                phoneValidation: {
                    country: phoneValidation.country,
                    countryCode: phoneValidation.countryCallingCode,
                    type: phoneValidation.type,
                    isValid: phoneValidation.isValid
                },
                totalBreaches: breaches.length,
                breaches: breaches,
                categorized: categorizedBreaches,
                piiAnalysis: piiReport,
                timestamp: new Date().toISOString(),
                sources: breachService.getActiveSources()
            };

            console.log(`✅ Found ${breaches.length} breach(es) for phone number`);

            res.json(response);

        } catch (error) {
            console.error('Error in checkPhone:', error);

            // Handle specific error types
            if (error.name === 'ValidationError') {
                return res.status(400).json({
                    error: 'Invalid phone number data',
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
                message: 'An unexpected error occurred while checking your phone number'
            });
        }
    }


    /**
     * Analyze phone number for additional risk factors
     * @param {Object} req - Express request object
     * @param {Object} res - Express response object
     */
    async analyzePhone(req, res) {
        try {
            const { phone, country = 'US' } = req.body;

            if (!phone) {
                return res.status(400).json({
                    error: 'Phone number is required for analysis'
                });
            }

            const phoneValidation = piiDetectionService.validatePhone(phone, country);
            
            if (!phoneValidation.isValid) {
                return res.status(400).json({
                    error: phoneValidation.error
                });
            }

            const analysis = {
                phoneNumber: phoneValidation.normalized.replace(/\d(?=\d{4})/g, '*'),
                country: phoneValidation.country,
                countryCode: phoneValidation.countryCallingCode,
                type: phoneValidation.type,
                carrier: phoneBreachService.identifyCarrier(phoneValidation.e164),
                riskFactors: phoneBreachService.analyzePhoneRiskFactors(phoneValidation),
                recommendations: piiDetectionService.generateRecommendations(phoneValidation, 'phone'),
                timestamp: new Date().toISOString()
            };

            res.json(analysis);

        } catch (error) {
            console.error('Error analyzing phone:', error);
            res.status(500).json({
                error: 'Failed to analyze phone number',
                message: error.message
            });
        }
    }

}

module.exports = new PhoneController();