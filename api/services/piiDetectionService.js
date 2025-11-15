const { parsePhoneNumber, isValidPhoneNumber, getCountryCallingCode } = require('libphonenumber-js');
const emailValidator = require('email-validator');
const crypto = require('crypto');

class PIIDetectionService {
    constructor() {
        // Regex patterns for various PII types
        this.patterns = {
            email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
            ipv4: /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g,
            ipv6: /(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}/g,
            ssn: /\b(?!000|666|9\d{2})\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g,
            creditCard: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
            password: /(?:password|pass|pwd)[\s:=]+[\w!@#$%^&*()_+-=[\]{}|;':",./<>?`~]+/gi,
            potentialCredentials: /(?:api[_-]?key|secret|token|auth|credential)[\s:=]+[\w-]+/gi,
            bankAccount: /\b\d{8,17}\b/g,  // Bank account numbers
            driverLicense: /\b[A-Z]{1,2}\d{6,8}\b/g,
            zipCode: /\b\d{5}(-\d{4})?\b/g,
            coordinates: /[-]?\d{1,3}\.\d+,\s*[-]?\d{1,3}\.\d+/g
        };

        // Common sensitive keywords
        this.sensitiveKeywords = [
            'password', 'passwd', 'pwd', 'secret', 'key', 'token', 'auth',
            'credential', 'login', 'signin', 'username', 'user', 'account',
            'private', 'confidential', 'restricted', 'internal', 'sensitive',
            'ssn', 'social security', 'tax id', 'driver license', 'passport',
            'credit card', 'bank account', 'routing number', 'medical',
            'healthcare', 'insurance', 'diagnosis', 'treatment'
        ];

        // Risk scoring weights
        this.riskWeights = {
            password: 50,
            creditCard: 50,
            ssn: 50,
            bankAccount: 45,
            potentialCredentials: 40,
            phone: 20,
            email: 10,
            ipv4: 25,
            ipv6: 25,
            coordinates: 30,
            driverLicense: 35,
            sensitiveContext: 15
        };
    }

    /**
     * Validate and normalize phone number
     * @param {string} phoneInput - Raw phone input
     * @param {string} defaultCountry - Default country code (optional)
     * @returns {Object} - Validation result and normalized phone
     */
    validatePhone(phoneInput, defaultCountry = 'US') {
        try {
            if (!phoneInput || typeof phoneInput !== 'string') {
                return { isValid: false, error: 'Phone number is required' };
            }

            // Clean the input
            const cleaned = phoneInput.replace(/[^\d+()-\s]/g, '');
            
            if (!isValidPhoneNumber(cleaned, defaultCountry)) {
                return { isValid: false, error: 'Invalid phone number format' };
            }

            const phoneNumber = parsePhoneNumber(cleaned, defaultCountry);
            
            return {
                isValid: true,
                originalInput: phoneInput,
                cleaned: cleaned,
                normalized: phoneNumber.formatInternational(),
                e164: phoneNumber.format('E.164'),
                national: phoneNumber.formatNational(),
                country: phoneNumber.country,
                countryCallingCode: phoneNumber.countryCallingCode,
                type: phoneNumber.getType(),
                isPossible: phoneNumber.isPossible(),
                isValid: phoneNumber.isValid()
            };
        } catch (error) {
            return { 
                isValid: false, 
                error: `Phone validation failed: ${error.message}`,
                originalInput: phoneInput
            };
        }
    }

    /**
     * Validate email address
     * @param {string} email - Email to validate
     * @returns {Object} - Validation result
     */
    validateEmail(email) {
        if (!email || typeof email !== 'string') {
            return { isValid: false, error: 'Email address is required' };
        }

        const trimmed = email.trim().toLowerCase();
        const isValid = emailValidator.validate(trimmed);
        
        if (!isValid) {
            return { isValid: false, error: 'Invalid email format' };
        }

        const [localPart, domain] = trimmed.split('@');
        
        return {
            isValid: true,
            originalInput: email,
            normalized: trimmed,
            localPart,
            domain,
            isDisposable: this.isDisposableEmail(domain),
            riskLevel: this.calculateEmailRisk(trimmed, domain)
        };
    }

    /**
     * Check if email domain is disposable
     * @param {string} domain - Email domain
     * @returns {boolean} - Whether domain is disposable
     */
    isDisposableEmail(domain) {
        const disposableDomains = [
            '10minutemail.com', 'tempmail.org', 'guerrillamail.com',
            'mailinator.com', 'throwaway.email', 'temp-mail.org',
            'yopmail.com', 'getairmail.com', 'fakemailgenerator.com'
        ];
        
        return disposableDomains.includes(domain.toLowerCase());
    }

    /**
     * Calculate email risk level
     * @param {string} email - Email address
     * @param {string} domain - Email domain
     * @returns {string} - Risk level
     */
    calculateEmailRisk(email, domain) {
        if (this.isDisposableEmail(domain)) return 'high';
        if (domain.includes('temp') || domain.includes('throw')) return 'medium';
        return 'low';
    }

    /**
     * Extract all PII from text content
     * @param {string} text - Text to analyze
     * @param {string} source - Source of the text (optional)
     * @returns {Object} - Detected PII information
     */
    extractPII(text, source = 'unknown') {
        if (!text || typeof text !== 'string') {
            return { detectedPII: {}, riskScore: 0, source };
        }

        const detectedPII = {};
        let totalRiskScore = 0;
        const confidenceFactors = [];

        // Extract emails
        const emails = [...text.matchAll(this.patterns.email)].map(match => match[0]);
        if (emails.length > 0) {
            detectedPII.emails = emails.map(email => this.validateEmail(email));
            totalRiskScore += emails.length * this.riskWeights.email;
            confidenceFactors.push(`Found ${emails.length} email(s)`);
        }

        // Extract phone numbers (multiple formats)
        const phoneMatches = this.extractPhoneNumbers(text);
        if (phoneMatches.length > 0) {
            detectedPII.phoneNumbers = phoneMatches;
            totalRiskScore += phoneMatches.length * this.riskWeights.phone;
            confidenceFactors.push(`Found ${phoneMatches.length} phone number(s)`);
        }

        // Extract IP addresses
        const ipv4s = [...text.matchAll(this.patterns.ipv4)].map(match => match[0]);
        const ipv6s = [...text.matchAll(this.patterns.ipv6)].map(match => match[0]);
        if (ipv4s.length > 0 || ipv6s.length > 0) {
            detectedPII.ipAddresses = { ipv4: ipv4s, ipv6: ipv6s };
            totalRiskScore += (ipv4s.length * this.riskWeights.ipv4) + (ipv6s.length * this.riskWeights.ipv6);
            confidenceFactors.push(`Found ${ipv4s.length + ipv6s.length} IP address(es)`);
        }

        // Extract potential passwords
        const passwords = [...text.matchAll(this.patterns.password)].map(match => match[0]);
        if (passwords.length > 0) {
            detectedPII.passwords = passwords.map(pwd => ({
                context: pwd,
                masked: this.maskSensitiveData(pwd),
                strength: this.assessPasswordStrength(pwd)
            }));
            totalRiskScore += passwords.length * this.riskWeights.password;
            confidenceFactors.push(`Found ${passwords.length} potential password(s)`);
        }

        // Extract SSNs
        const ssns = [...text.matchAll(this.patterns.ssn)].map(match => match[0]);
        if (ssns.length > 0) {
            detectedPII.socialSecurityNumbers = ssns.map(ssn => this.maskSensitiveData(ssn));
            totalRiskScore += ssns.length * this.riskWeights.ssn;
            confidenceFactors.push(`Found ${ssns.length} SSN(s)`);
        }

        // Extract credit card numbers
        const creditCards = [...text.matchAll(this.patterns.creditCard)].map(match => match[0]);
        if (creditCards.length > 0) {
            detectedPII.creditCards = creditCards.map(card => ({
                masked: this.maskCreditCard(card),
                type: this.identifyCardType(card)
            }));
            totalRiskScore += creditCards.length * this.riskWeights.creditCard;
            confidenceFactors.push(`Found ${creditCards.length} credit card(s)`);
        }

        // Extract coordinates
        const coordinates = [...text.matchAll(this.patterns.coordinates)].map(match => match[0]);
        if (coordinates.length > 0) {
            detectedPII.coordinates = coordinates;
            totalRiskScore += coordinates.length * this.riskWeights.coordinates;
            confidenceFactors.push(`Found ${coordinates.length} coordinate(s)`);
        }

        // Check for sensitive context
        const sensitiveContexts = this.findSensitiveContext(text);
        if (sensitiveContexts.length > 0) {
            detectedPII.sensitiveContexts = sensitiveContexts;
            totalRiskScore += sensitiveContexts.length * this.riskWeights.sensitiveContext;
            confidenceFactors.push(`Found ${sensitiveContexts.length} sensitive context(s)`);
        }

        // Calculate final risk score (0-100)
        const finalRiskScore = Math.min(100, totalRiskScore);
        
        return {
            detectedPII,
            riskScore: finalRiskScore,
            riskLevel: this.categorizeRiskScore(finalRiskScore),
            confidenceFactors,
            source,
            timestamp: new Date().toISOString(),
            hash: this.hashContent(text)
        };
    }

    /**
     * Extract phone numbers from text with multiple format support
     * @param {string} text - Text to analyze
     * @returns {Array} - Detected phone numbers
     */
    extractPhoneNumbers(text) {
        const phoneNumbers = [];
        
        // Phone number patterns for different formats
        const phonePatterns = [
            /\b\+?\d{1,3}[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, // International format
            /\b\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, // US format
            /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g, // Simple format
            /\b\+\d{1,3}\s?\d{1,14}\b/g // Generic international
        ];

        phonePatterns.forEach(pattern => {
            const matches = [...text.matchAll(pattern)];
            matches.forEach(match => {
                const phoneValidation = this.validatePhone(match[0]);
                if (phoneValidation.isValid) {
                    phoneNumbers.push(phoneValidation);
                }
            });
        });

        // Deduplicate by E.164 format
        const uniquePhones = [];
        const seenE164 = new Set();
        
        phoneNumbers.forEach(phone => {
            if (phone.e164 && !seenE164.has(phone.e164)) {
                seenE164.add(phone.e164);
                uniquePhones.push(phone);
            }
        });

        return uniquePhones;
    }

    /**
     * Find sensitive context in text
     * @param {string} text - Text to analyze
     * @returns {Array} - Sensitive contexts found
     */
    findSensitiveContext(text) {
        const contexts = [];
        const lowerText = text.toLowerCase();

        this.sensitiveKeywords.forEach(keyword => {
            if (lowerText.includes(keyword)) {
                const contextMatch = this.extractContext(text, keyword, 50);
                contexts.push({
                    keyword,
                    context: contextMatch,
                    position: lowerText.indexOf(keyword)
                });
            }
        });

        return contexts;
    }

    /**
     * Extract context around a keyword
     * @param {string} text - Full text
     * @param {string} keyword - Keyword to find
     * @param {number} contextLength - Characters around keyword
     * @returns {string} - Context string
     */
    extractContext(text, keyword, contextLength = 50) {
        const index = text.toLowerCase().indexOf(keyword.toLowerCase());
        if (index === -1) return '';

        const start = Math.max(0, index - contextLength);
        const end = Math.min(text.length, index + keyword.length + contextLength);
        
        return text.substring(start, end).replace(/\s+/g, ' ').trim();
    }

    /**
     * Mask sensitive data for safe display
     * @param {string} data - Data to mask
     * @returns {string} - Masked data
     */
    maskSensitiveData(data) {
        if (!data || data.length < 4) return '***';
        
        const visibleStart = 2;
        const visibleEnd = 2;
        const middle = '*'.repeat(Math.max(3, data.length - visibleStart - visibleEnd));
        
        return data.substring(0, visibleStart) + middle + data.substring(data.length - visibleEnd);
    }

    /**
     * Mask credit card number
     * @param {string} cardNumber - Credit card number
     * @returns {string} - Masked card number
     */
    maskCreditCard(cardNumber) {
        const cleaned = cardNumber.replace(/[^0-9]/g, '');
        if (cleaned.length < 4) return '****';
        
        const lastFour = cleaned.slice(-4);
        return `****-****-****-${lastFour}`;
    }

    /**
     * Identify credit card type
     * @param {string} cardNumber - Credit card number
     * @returns {string} - Card type
     */
    identifyCardType(cardNumber) {
        const cleaned = cardNumber.replace(/[^0-9]/g, '');
        
        if (/^4/.test(cleaned)) return 'Visa';
        if (/^5[1-5]/.test(cleaned)) return 'MasterCard';
        if (/^3[47]/.test(cleaned)) return 'American Express';
        if (/^6/.test(cleaned)) return 'Discover';
        
        return 'Unknown';
    }

    /**
     * Assess password strength
     * @param {string} password - Password to assess
     * @returns {Object} - Strength assessment
     */
    assessPasswordStrength(password) {
        let score = 0;
        const checks = {
            length: password.length >= 8,
            uppercase: /[A-Z]/.test(password),
            lowercase: /[a-z]/.test(password),
            numbers: /\d/.test(password),
            symbols: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)
        };

        score = Object.values(checks).filter(Boolean).length;
        
        let strength = 'Very Weak';
        if (score >= 4) strength = 'Strong';
        else if (score >= 3) strength = 'Medium';
        else if (score >= 2) strength = 'Weak';

        return { score, strength, checks };
    }

    /**
     * Categorize risk score into levels
     * @param {number} score - Numeric risk score
     * @returns {string} - Risk level
     */
    categorizeRiskScore(score) {
        if (score >= 76) return 'critical';
        if (score >= 51) return 'high';
        if (score >= 26) return 'medium';
        return 'low';
    }

    /**
     * Generate hash of content for deduplication
     * @param {string} content - Content to hash
     * @returns {string} - SHA-256 hash
     */
    hashContent(content) {
        return crypto.createHash('sha256').update(content).digest('hex');
    }

    /**
     * Generate comprehensive PII report
     * @param {string} identifier - Email or phone to analyze
     * @param {string} type - 'email' or 'phone'
     * @returns {Object} - Comprehensive PII analysis report
     */
    async generatePIIReport(identifier, type = 'email') {
        const report = {
            identifier: this.maskSensitiveData(identifier),
            type,
            timestamp: new Date().toISOString(),
            analysis: {},
            recommendations: [],
            riskScore: 0,
            riskLevel: 'low'
        };

        if (type === 'email') {
            report.analysis = this.validateEmail(identifier);
        } else if (type === 'phone') {
            report.analysis = this.validatePhone(identifier);
        }

        // Generate recommendations based on analysis
        report.recommendations = this.generateRecommendations(report.analysis, type);
        
        return report;
    }

    /**
     * Generate security recommendations
     * @param {Object} analysis - Analysis results
     * @param {string} type - Analysis type
     * @returns {Array} - Security recommendations
     */
    generateRecommendations(analysis, type) {
        const recommendations = [];

        if (type === 'email' && analysis.isValid) {
            if (analysis.isDisposable) {
                recommendations.push('⚠️ Disposable email detected - consider using a permanent email');
            }
            recommendations.push('🔒 Enable 2FA on all accounts using this email');
            recommendations.push('📧 Monitor for breach notifications');
            recommendations.push('🔍 Regularly check this email in breach databases');
        }

        if (type === 'phone' && analysis.isValid) {
            recommendations.push('📱 Enable SMS 2FA carefully - SIM swapping risk exists');
            recommendations.push('🔐 Use authenticator apps instead of SMS when possible');
            recommendations.push('📞 Be cautious of unsolicited calls/texts');
            recommendations.push('🛡️ Monitor phone bill for unauthorized charges');
        }

        return recommendations;
    }
}

module.exports = new PIIDetectionService();