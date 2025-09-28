class RiskCategorizationService {
    constructor() {
        // Define data types and their risk levels
        this.dataTypeRisks = {
            critical: [
                'passwords',
                'password',
                'pwd',
                'credit card',
                'credit cards',
                'payment card',
                'payment cards',
                'bank account',
                'bank accounts',
                'banking information',
                'social security',
                'ssn',
                'tax id',
                'national id',
                'passport',
                'driver license',
                'medical record',
                'health record',
                'financial',
                'crypto wallet',
                'private key',
                'security question',
                'security questions',
                'authentication token',
                'access token'
            ],
            high: [
                'phone number',
                'phone numbers',
                'mobile number',
                'telephone',
                'address',
                'addresses',
                'home address',
                'physical address',
                'date of birth',
                'birth date',
                'age',
                'ip address',
                'ip addresses',
                'geographic location',
                'geolocation',
                'personal description',
                'bio',
                'biography',
                'job title',
                'employer',
                'workplace',
                'school',
                'education',
                'salary',
                'income',
                'family member',
                'family members',
                'relationship',
                'marital status'
            ],
            medium: [
                'email address',
                'email addresses',
                'username',
                'usernames',
                'user id',
                'account number',
                'website activity',
                'purchase history',
                'search history',
                'interests',
                'preferences',
                'avatar',
                'profile picture',
                'instant messenger',
                'chat logs',
                'private message',
                'forum posts',
                'social connection',
                'friend list',
                'contact list'
            ],
            low: [
                'names',
                'name',
                'nickname',
                'gender',
                'spoken language',
                'time zone',
                'country',
                'website',
                'blog',
                'social media profile',
                'public key',
                'signature',
                'years of birth',
                'graduation year'
            ]
        };

        // Breach characteristics that affect risk level
        this.riskFactors = {
            critical: {
                minPwnCount: 100000000, // 100M+ affected accounts
                sensitiveServices: [
                    'bank',
                    'financial',
                    'payment',
                    'government',
                    'healthcare',
                    'medical',
                    'insurance',
                    'crypto',
                    'wallet'
                ]
            },
            high: {
                minPwnCount: 10000000, // 10M+ affected accounts
                sensitiveServices: [
                    'social media',
                    'dating',
                    'employment',
                    'education',
                    'shopping',
                    'ecommerce',
                    'cloud storage',
                    'email provider'
                ]
            }
        };
    }

    /**
     * Categorize breaches by risk level
     * @param {Array} breaches - Array of breach objects
     * @returns {Object} - Categorized breaches
     */
    async categorizeBreaches(breaches) {
        const categorized = {
            critical: [],
            high: [],
            info: []
        };

        for (const breach of breaches) {
            const riskLevel = await this.calculateRiskLevel(breach);
            categorized[riskLevel].push({
                ...breach,
                calculatedRiskLevel: riskLevel,
                riskFactors: this.getRiskFactors(breach, riskLevel)
            });
        }

        return categorized;
    }

    /**
     * Calculate risk level for a single breach
     * @param {Object} breach - Breach object
     * @returns {string} - Risk level (critical, high, info)
     */
    async calculateRiskLevel(breach) {
        let score = 0;
        const factors = [];

        // Analyze data types compromised
        const dataTypeScore = this.analyzeDataTypes(breach.DataClasses || []);
        score += dataTypeScore.score;
        factors.push(...dataTypeScore.factors);

        // Analyze breach characteristics
        const breachScore = this.analyzeBreachCharacteristics(breach);
        score += breachScore.score;
        factors.push(...breachScore.factors);

        // Analyze service sensitivity
        const serviceScore = this.analyzeServiceSensitivity(breach);
        score += serviceScore.score;
        factors.push(...serviceScore.factors);

        // Analyze breach recency
        const recencyScore = this.analyzeBreachRecency(breach);
        score += recencyScore.score;
        factors.push(...recencyScore.factors);

        // Determine final risk level based on score
        if (score >= 80) return 'critical';
        if (score >= 40) return 'high';
        return 'info';
    }

    /**
     * Analyze compromised data types
     * @param {Array} dataClasses - Array of data types
     * @returns {Object} - Score and factors
     */
    analyzeDataTypes(dataClasses) {
        let score = 0;
        const factors = [];

        for (const dataClass of dataClasses) {
            const lowerDataClass = dataClass.toLowerCase();
            
            // Check critical data types
            if (this.dataTypeRisks.critical.some(critical => 
                lowerDataClass.includes(critical))) {
                score += 50;
                factors.push(`Critical data: ${dataClass}`);
                continue;
            }

            // Check high risk data types
            if (this.dataTypeRisks.high.some(high => 
                lowerDataClass.includes(high))) {
                score += 25;
                factors.push(`Sensitive data: ${dataClass}`);
                continue;
            }

            // Check medium risk data types
            if (this.dataTypeRisks.medium.some(medium => 
                lowerDataClass.includes(medium))) {
                score += 10;
                factors.push(`Personal data: ${dataClass}`);
                continue;
            }

            // Low risk data types
            score += 5;
            factors.push(`Basic data: ${dataClass}`);
        }

        return { score, factors };
    }

    /**
     * Analyze breach characteristics
     * @param {Object} breach - Breach object
     * @returns {Object} - Score and factors
     */
    analyzeBreachCharacteristics(breach) {
        let score = 0;
        const factors = [];

        // Analyze affected account count
        const pwnCount = breach.PwnCount || 0;
        if (pwnCount >= this.riskFactors.critical.minPwnCount) {
            score += 30;
            factors.push(`Massive breach: ${pwnCount.toLocaleString()} accounts`);
        } else if (pwnCount >= this.riskFactors.high.minPwnCount) {
            score += 15;
            factors.push(`Large breach: ${pwnCount.toLocaleString()} accounts`);
        } else if (pwnCount > 100000) {
            score += 5;
            factors.push(`Medium breach: ${pwnCount.toLocaleString()} accounts`);
        }

        // Analyze breach flags
        if (breach.IsSensitive) {
            score += 20;
            factors.push('Flagged as sensitive breach');
        }

        if (breach.IsVerified) {
            score += 10;
            factors.push('Verified breach');
        } else {
            factors.push('Unverified breach');
        }

        if (breach.IsFabricated) {
            score -= 20;
            factors.push('Potentially fabricated data');
        }

        if (breach.IsSpamList) {
            score -= 10;
            factors.push('Spam list (lower risk)');
        }

        return { score, factors };
    }

    /**
     * Analyze service sensitivity based on domain/name
     * @param {Object} breach - Breach object
     * @returns {Object} - Score and factors
     */
    analyzeServiceSensitivity(breach) {
        let score = 0;
        const factors = [];

        const serviceName = (breach.Name || '').toLowerCase();
        const domain = (breach.Domain || '').toLowerCase();
        const description = (breach.Description || '').toLowerCase();

        // Check for critical services
        if (this.riskFactors.critical.sensitiveServices.some(service => 
            serviceName.includes(service) || domain.includes(service) || description.includes(service))) {
            score += 25;
            factors.push('Critical service type');
        }
        // Check for high-risk services
        else if (this.riskFactors.high.sensitiveServices.some(service => 
            serviceName.includes(service) || domain.includes(service) || description.includes(service))) {
            score += 15;
            factors.push('High-risk service type');
        }

        return { score, factors };
    }

    /**
     * Analyze breach recency
     * @param {Object} breach - Breach object
     * @returns {Object} - Score and factors
     */
    analyzeBreachRecency(breach) {
        let score = 0;
        const factors = [];

        if (!breach.BreachDate) {
            return { score, factors };
        }

        const breachDate = new Date(breach.BreachDate);
        const now = new Date();
        const monthsAgo = (now - breachDate) / (1000 * 60 * 60 * 24 * 30);

        if (monthsAgo <= 12) {
            score += 15;
            factors.push('Recent breach (within 1 year)');
        } else if (monthsAgo <= 36) {
            score += 10;
            factors.push('Relatively recent breach (within 3 years)');
        } else if (monthsAgo <= 60) {
            score += 5;
            factors.push('Older breach (within 5 years)');
        } else {
            factors.push('Old breach (over 5 years ago)');
        }

        return { score, factors };
    }

    /**
     * Get risk factors for a breach
     * @param {Object} breach - Breach object
     * @param {string} riskLevel - Calculated risk level
     * @returns {Array} - Array of risk factors
     */
    getRiskFactors(breach, riskLevel) {
        const factors = [];
        
        // Data type analysis
        const dataTypeAnalysis = this.analyzeDataTypes(breach.DataClasses || []);
        factors.push(...dataTypeAnalysis.factors);

        // Breach characteristics
        const breachAnalysis = this.analyzeBreachCharacteristics(breach);
        factors.push(...breachAnalysis.factors);

        // Service sensitivity
        const serviceAnalysis = this.analyzeServiceSensitivity(breach);
        factors.push(...serviceAnalysis.factors);

        // Recency analysis
        const recencyAnalysis = this.analyzeBreachRecency(breach);
        factors.push(...recencyAnalysis.factors);

        return factors;
    }

    /**
     * Get recommendations based on risk level
     * @param {string} riskLevel - Risk level
     * @param {Object} breach - Breach object
     * @returns {Array} - Array of recommendations
     */
    getRecommendations(riskLevel, breach) {
        const recommendations = [];

        switch (riskLevel) {
            case 'critical':
                recommendations.push('🚨 URGENT: Change passwords immediately');
                recommendations.push('🔐 Enable two-factor authentication (2FA)');
                recommendations.push('💳 Monitor financial accounts closely');
                recommendations.push('🛡️ Consider identity monitoring services');
                if (breach.DataClasses?.some(dc => dc.toLowerCase().includes('credit'))) {
                    recommendations.push('💰 Consider freezing your credit reports');
                }
                break;

            case 'high':
                recommendations.push('🔑 Change your password for this service');
                recommendations.push('🛡️ Enable 2FA where available');
                recommendations.push('👀 Monitor accounts for unusual activity');
                recommendations.push('📧 Be cautious of phishing attempts');
                break;

            case 'info':
                recommendations.push('ℹ️ Be aware your email may be on lists');
                recommendations.push('📧 Watch for increased spam/phishing');
                recommendations.push('🔍 Review privacy settings on accounts');
                break;
        }

        return recommendations;
    }

    /**
     * Generate risk summary
     * @param {Object} categorizedBreaches - Categorized breaches
     * @returns {Object} - Risk summary
     */
    generateRiskSummary(categorizedBreaches) {
        const totalBreaches = Object.values(categorizedBreaches).reduce((sum, arr) => sum + arr.length, 0);
        
        let overallRisk = 'low';
        if (categorizedBreaches.critical.length > 0) {
            overallRisk = 'critical';
        } else if (categorizedBreaches.high.length > 0) {
            overallRisk = 'high';
        } else if (totalBreaches > 0) {
            overallRisk = 'medium';
        }

        return {
            overallRisk,
            totalBreaches,
            breakdown: {
                critical: categorizedBreaches.critical.length,
                high: categorizedBreaches.high.length,
                info: categorizedBreaches.info.length
            },
            recommendations: this.getRecommendations(overallRisk, null)
        };
    }
}

module.exports = new RiskCategorizationService();