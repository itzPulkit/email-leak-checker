class VisualizationService {
    constructor() {
        // Color scheme for different risk levels
        this.riskColors = {
            critical: '#dc3545',  // Red
            high: '#fd7e14',      // Orange
            medium: '#ffc107',    // Yellow  
            low: '#28a745',       // Green
            info: '#17a2b8'       // Teal
        };

        // Platform/source type colors
        this.platformColors = {
            'social_media': '#1877f2',     // Facebook blue
            'email_provider': '#ea4335',   // Gmail red
            'ecommerce': '#ff9900',        // Amazon orange
            'gaming': '#00d4aa',           // Gaming green
            'dating': '#ff4458',           // Dating pink
            'financial': '#003d82',        // Financial blue
            'government': '#2e3440',       // Government dark
            'healthcare': '#ff6b6b',       // Healthcare red
            'education': '#4ecdc4',        // Education teal
            'technology': '#6c5ce7',       // Tech purple
            'unknown': '#6c757d'           // Gray
        };
    }

    /**
     * Generate Mermaid flowchart for breach visualization (optimized)
     * @param {Object} data - Breach data with categorization
     * @param {string} identifier - Email/phone identifier
     * @param {string} type - 'email' or 'phone'
     * @returns {Object} - Mermaid diagram data
     */
    generateBreachFlowchart(data, identifier, type = 'email') {
        let { categorized, totalBreaches } = data;
        const maskedIdentifier = this.maskIdentifier(identifier, type);

        // If no data exists, create minimal sample data for visualization
        if (!totalBreaches || totalBreaches === 0) {
            const sampleData = this.createSampleFlowchartData(identifier, type);
            categorized = sampleData.categorized;
            totalBreaches = sampleData.totalBreaches;
        }

        // Optimize for performance - limit nodes to prevent slow rendering
        const maxBreachesPerLevel = 3;
        const maxDataTypes = 2;

        // Start building simplified Mermaid diagram
        const mermaidParts = ['flowchart TD'];
        let nodeId = 0;

        // Root node (user identifier)
        const rootId = `A${nodeId++}`;
        mermaidParts.push(`    ${rootId}[\"📱 ${maskedIdentifier}\\n${type.toUpperCase()}\"]`);

        // Risk level summary nodes
        const riskLevels = ['critical', 'high', 'medium', 'info'];
        const riskNodes = {};
        const riskEmojis = { critical: '🚨', high: '⚠️', medium: '🔶', info: 'ℹ️' };
        const riskColors = { critical: 'fill:#ff6b6b', high: '#ffa726', medium: '#ffeb3b', info: '#42a5f5' };

        riskLevels.forEach(level => {
            const breaches = categorized[level] || [];
            if (breaches.length > 0) {
                const levelNodeId = `${level[0].toUpperCase()}${nodeId++}`;
                riskNodes[level] = levelNodeId;
                const count = breaches.length;
                const emoji = riskEmojis[level] || '📊';
                
                mermaidParts.push(`    ${levelNodeId}[\"${emoji} ${level.toUpperCase()}\\n${count} breach${count !== 1 ? 'es' : ''}\"]`);
                mermaidParts.push(`    ${rootId} --> ${levelNodeId}`);
            }
        });

        // Add individual breach nodes (limited for performance)
        riskLevels.forEach(level => {
            const breaches = categorized[level] || [];
            if (breaches.length > 0 && riskNodes[level]) {
                const limitedBreaches = breaches.slice(0, maxBreachesPerLevel);
                
                limitedBreaches.forEach((breach, index) => {
                    const breachNodeId = `B${level[0]}${nodeId++}`;
                    const breachName = this.truncateText(breach.Name || 'Unknown', 15);
                    const year = breach.BreachDate ? new Date(breach.BreachDate).getFullYear() : '???';
                    const count = breach.PwnCount ? this.formatNumber(breach.PwnCount) : '?';
                    
                    mermaidParts.push(`    ${breachNodeId}[\"${breachName}\\n${year} - ${count}\"]`);
                    mermaidParts.push(`    ${riskNodes[level]} --> ${breachNodeId}`);
                });
                
                // Add "more" node if there are additional breaches
                if (breaches.length > maxBreachesPerLevel) {
                    const moreNodeId = `M${level[0]}${nodeId++}`;
                    const remaining = breaches.length - maxBreachesPerLevel;
                    mermaidParts.push(`    ${moreNodeId}[\"... +${remaining} more\"]`);
                    mermaidParts.push(`    ${riskNodes[level]} --> ${moreNodeId}`);
                }
            }
        });

        // Add styling
        mermaidParts.push('');
        mermaidParts.push('    %% Styling');
        mermaidParts.push(`    style ${rootId} fill:#2c3e50,stroke:#34495e,stroke-width:3px,color:#fff`);
        
        Object.entries(riskNodes).forEach(([level, nodeId]) => {
            const color = riskColors[level] || '#95a5a6';
            mermaidParts.push(`    style ${nodeId} ${color},stroke:#333,stroke-width:2px,color:#fff`);
        });

        const mermaidCode = mermaidParts.join('\n');

        return {
            mermaidCode,
            summary: {
                identifier: maskedIdentifier,
                type: type,
                totalBreaches: totalBreaches,
                riskBreakdown: {
                    critical: categorized.critical?.length || 0,
                    high: categorized.high?.length || 0,
                    medium: categorized.medium?.length || 0,
                    info: categorized.info?.length || 0
                }
            },
            metadata: {
                generatedAt: new Date().toISOString(),
                nodes: nodeId,
                complexity: this.calculateComplexity(totalBreaches, nodeId),
                optimized: true
            }
        };
    }

    /**
     * Generate platform-based network visualization
     * @param {Array} breaches - Array of breach objects
     * @param {string} identifier - User identifier
     * @returns {Object} - Network visualization data
     */
    generatePlatformNetwork(breaches, identifier) {
        const nodes = [];
        const edges = [];
        const platforms = new Set();

        // Create user node
        nodes.push({
            id: 'user',
            label: this.maskIdentifier(identifier, 'email'),
            type: 'user',
            color: '#2c3e50',
            size: 20,
            x: 0,
            y: 0
        });

        breaches.forEach((breach, index) => {
            const platformType = this.classifyPlatform(breach.Name, breach.Domain, breach.Description);
            const platformId = `platform_${platformType}`;
            
            // Add platform node if not already added
            if (!platforms.has(platformType)) {
                platforms.add(platformType);
                nodes.push({
                    id: platformId,
                    label: this.formatPlatformName(platformType),
                    type: 'platform',
                    color: this.platformColors[platformType] || this.platformColors.unknown,
                    size: 15,
                    x: Math.cos(nodes.length * 0.5) * 150,
                    y: Math.sin(nodes.length * 0.5) * 150
                });

                // Connect user to platform
                edges.push({
                    id: `user_to_${platformId}`,
                    source: 'user',
                    target: platformId,
                    color: '#95a5a6',
                    weight: 1
                });
            }

            // Add individual breach node
            const breachId = `breach_${index}`;
            nodes.push({
                id: breachId,
                label: breach.Name || 'Unknown',
                type: 'breach',
                riskLevel: breach.RiskLevel || 'medium',
                color: this.riskColors[breach.RiskLevel] || this.riskColors.medium,
                size: Math.max(8, Math.min(15, Math.log10(breach.PwnCount || 1000) * 2)),
                breachDate: breach.BreachDate,
                pwnCount: breach.PwnCount,
                x: Math.cos(index * 0.3) * 200 + Math.random() * 50,
                y: Math.sin(index * 0.3) * 200 + Math.random() * 50
            });

            // Connect platform to breach
            edges.push({
                id: `${platformId}_to_${breachId}`,
                source: platformId,
                target: breachId,
                color: this.riskColors[breach.RiskLevel] || this.riskColors.medium,
                weight: this.calculateRiskWeight(breach.RiskLevel)
            });
        });

        return {
            nodes,
            edges,
            metadata: {
                totalPlatforms: platforms.size,
                totalBreaches: breaches.length,
                generatedAt: new Date().toISOString()
            }
        };
    }

    /**
     * Generate timeline visualization data
     * @param {Array} breaches - Array of breach objects
     * @returns {Object} - Timeline data for visualization
     */
    generateTimelineVisualization(breaches) {
        const timelineData = breaches
            .filter(breach => breach.BreachDate)
            .map(breach => ({
                date: new Date(breach.BreachDate),
                name: breach.Name,
                riskLevel: breach.RiskLevel || 'medium',
                pwnCount: breach.PwnCount,
                description: breach.Description,
                dataClasses: breach.DataClasses
            }))
            .sort((a, b) => a.date - b.date);

        // Group by year for summary
        const yearSummary = {};
        timelineData.forEach(item => {
            const year = item.date.getFullYear();
            if (!yearSummary[year]) {
                yearSummary[year] = {
                    count: 0,
                    totalAffected: 0,
                    riskLevels: { critical: 0, high: 0, medium: 0, low: 0 }
                };
            }
            yearSummary[year].count++;
            yearSummary[year].totalAffected += item.pwnCount || 0;
            yearSummary[year].riskLevels[item.riskLevel]++;
        });

        return {
            timeline: timelineData,
            yearSummary,
            chartData: this.generateChartData(timelineData),
            metadata: {
                dateRange: {
                    earliest: timelineData.length > 0 ? timelineData[0].date : null,
                    latest: timelineData.length > 0 ? timelineData[timelineData.length - 1].date : null
                },
                totalEvents: timelineData.length
            }
        };
    }

    /**
     * Generate risk distribution chart data
     * @param {Object} categorized - Categorized breaches
     * @returns {Object} - Chart data for risk visualization
     */
    generateRiskDistributionChart(categorized) {
        const data = [
            {
                label: 'Critical Risk',
                value: categorized.critical?.length || 0,
                color: this.riskColors.critical,
                percentage: 0
            },
            {
                label: 'High Risk', 
                value: categorized.high?.length || 0,
                color: this.riskColors.high,
                percentage: 0
            },
            {
                label: 'Medium Risk',
                value: categorized.medium?.length || 0,
                color: this.riskColors.medium,
                percentage: 0
            },
            {
                label: 'Info/Low Risk',
                value: categorized.info?.length || 0,
                color: this.riskColors.info,
                percentage: 0
            }
        ];

        const total = data.reduce((sum, item) => sum + item.value, 0);
        
        // If no data exists, create a "No Breaches" entry for visualization
        if (total === 0) {
            data.push({
                label: 'No Breaches Found',
                value: 1,
                color: '#28a745',
                percentage: 100
            });
        } else {
            // Calculate percentages for real data
            data.forEach(item => {
                item.percentage = total > 0 ? Math.round((item.value / total) * 100) : 0;
            });
        }

        return {
            pieChart: data.filter(item => item.value > 0),
            summary: {
                totalBreaches: total,
                highestRisk: data.reduce((max, item) => item.value > max.value ? item : max, data[0]),
                distribution: data.map(item => ({ level: item.label, count: item.value, percentage: item.percentage }))
            }
        };
    }

    /**
     * Generate comprehensive visualization report
     * @param {Object} breachData - Complete breach analysis data
     * @param {string} identifier - User identifier
     * @param {string} type - 'email' or 'phone'
     * @returns {Object} - Complete visualization package
     */
    generateVisualizationReport(breachData, identifier, type = 'email') {
        const { breaches, categorized, totalBreaches } = breachData;

        // If no real data, provide demo visualization but also ensure base visualization works
        if (!breaches || !breaches.length || totalBreaches === 0) {
            // Try to use demo data, but fall back to minimal visualization if needed
            try {
                return this.generateDemoVisualizationReport(identifier, type);
            } catch (error) {
                console.warn('Demo visualization failed, using minimal visualization:', error);
                return this.generateMinimalVisualizationReport(identifier, type);
            }
        }

        // Ensure categorized data exists
        const safeCategories = {
            critical: categorized?.critical || [],
            high: categorized?.high || [],
            medium: categorized?.medium || [],
            info: categorized?.info || []
        };

        const enhancedBreachData = {
            breaches: breaches || [],
            categorized: safeCategories,
            totalBreaches: totalBreaches || 0
        };

        return {
            identifier: this.maskIdentifier(identifier, type),
            type: type,
            summary: {
                totalBreaches: totalBreaches || 0,
                riskDistribution: this.generateRiskDistributionChart(safeCategories)
            },
            visualizations: {
                flowchart: this.generateBreachFlowchart(enhancedBreachData, identifier, type),
                networkGraph: this.generatePlatformNetwork(breaches || [], identifier),
                timeline: this.generateTimelineVisualization(breaches || []),
                riskChart: this.generateRiskDistributionChart(safeCategories)
            },
            recommendations: this.generateVisualizationRecommendations(safeCategories),
            metadata: {
                generatedAt: new Date().toISOString(),
                version: '1.0.0',
                dataSource: 'real'
            }
        };
    }

    /**
     * Generate demo visualization report when no real data is available
     * @param {string} identifier - User identifier
     * @param {string} type - 'email' or 'phone'
     * @returns {Object} - Demo visualization package
     */
    generateDemoVisualizationReport(identifier, type = 'email') {
        const maskedId = this.maskIdentifier(identifier, type);
        
        // Create demo breach data
        const demoBreaches = this.generateDemoBreaches(type);
        const demoCategorized = this.categorizeDemoBreaches(demoBreaches);
        
        const demoBreachData = {
            breaches: demoBreaches,
            categorized: demoCategorized,
            totalBreaches: demoBreaches.length
        };

        return {
            identifier: maskedId,
            type: type,
            summary: {
                totalBreaches: demoBreaches.length,
                riskDistribution: this.generateRiskDistributionChart(demoCategorized)
            },
            visualizations: {
                flowchart: this.generateBreachFlowchart(demoBreachData, identifier, type),
                networkGraph: this.generatePlatformNetwork(demoBreaches, identifier),
                timeline: this.generateTimelineVisualization(demoBreaches),
                riskChart: this.generateRiskDistributionChart(demoCategorized)
            },
            recommendations: [
                '✅ This is a demonstration of how breach data would appear',
                '🔍 No actual breaches were found for your identifier',
                '🛡️ Continue following good security practices',
                '📊 Enable monitoring to stay informed about future breaches'
            ],
            metadata: {
                generatedAt: new Date().toISOString(),
                version: '1.0.0',
                dataSource: 'demo',
                note: 'This is demonstration data - no actual breaches found'
            }
        };
    }

    /**
     * Generate demo breach data for visualization
     * @param {string} type - 'email' or 'phone'
     * @returns {Array} - Demo breach objects
     */
    generateDemoBreaches(type) {
        const currentYear = new Date().getFullYear();
        
        return [
            {
                Name: 'Demo Social Media Platform',
                Title: 'Social Media Demo Breach',
                Domain: 'demo-social.com',
                BreachDate: `${currentYear - 2}-03-15`,
                AddedDate: new Date().toISOString(),
                PwnCount: 2500000,
                Description: `Demo breach showing how ${type} data might appear in a social media breach`,
                DataClasses: [
                    type === 'email' ? 'Email addresses' : 'Phone numbers',
                    'Names',
                    'User profiles',
                    'Profile pictures'
                ],
                IsVerified: true,
                IsFabricated: false,
                IsSensitive: false,
                IsRetired: false,
                IsSpamList: false,
                IsMalware: false,
                Source: 'Demo Database',
                RiskLevel: 'high'
            },
            {
                Name: 'Demo E-commerce Site',
                Title: 'E-commerce Demo Breach',
                Domain: 'demo-shop.com',
                BreachDate: `${currentYear - 1}-08-22`,
                AddedDate: new Date().toISOString(),
                PwnCount: 1200000,
                Description: `Demo breach from e-commerce platform containing ${type} data`,
                DataClasses: [
                    type === 'email' ? 'Email addresses' : 'Phone numbers',
                    'Names',
                    'Purchase history',
                    'Addresses'
                ],
                IsVerified: true,
                IsFabricated: false,
                IsSensitive: false,
                IsRetired: false,
                IsSpamList: false,
                IsMalware: false,
                Source: 'Demo Database',
                RiskLevel: 'medium'
            },
            {
                Name: 'Demo Newsletter Service',
                Title: 'Newsletter Demo Breach',
                Domain: 'demo-newsletter.com',
                BreachDate: `${currentYear - 3}-11-10`,
                AddedDate: new Date().toISOString(),
                PwnCount: 500000,
                Description: `Demo newsletter service breach with ${type} information`,
                DataClasses: [
                    type === 'email' ? 'Email addresses' : 'Phone numbers',
                    'Names',
                    'Newsletter preferences'
                ],
                IsVerified: true,
                IsFabricated: false,
                IsSensitive: false,
                IsRetired: false,
                IsSpamList: false,
                IsMalware: false,
                Source: 'Demo Database',
                RiskLevel: 'info'
            }
        ];
    }

    /**
     * Categorize demo breaches by risk level
     * @param {Array} demoBreaches - Demo breach objects
     * @returns {Object} - Categorized demo breaches
     */
    categorizeDemoBreaches(demoBreaches) {
        const categorized = {
            critical: [],
            high: [],
            medium: [],
            info: []
        };

        demoBreaches.forEach(breach => {
            const risk = breach.RiskLevel || 'medium';
            if (categorized[risk]) {
                categorized[risk].push(breach);
            } else {
                categorized.medium.push(breach);
            }
        });

        return categorized;
    }

    /**
     * Generate Mermaid CSS classes
     * @returns {string} - CSS class definitions for Mermaid
     */
    generateMermaidCSS() {
        return `
    classDef userNode fill:#2c3e50,stroke:#34495e,stroke-width:3px,color:#fff
    classDef criticalRisk fill:#dc3545,stroke:#c82333,stroke-width:2px,color:#fff
    classDef highRisk fill:#fd7e14,stroke:#fd7e14,stroke-width:2px,color:#fff
    classDef infoRisk fill:#17a2b8,stroke:#138496,stroke-width:2px,color:#fff
    classDef breach fill:#6c757d,stroke:#5a6268,stroke-width:1px,color:#fff
    classDef dataType fill:#f8f9fa,stroke:#dee2e6,stroke-width:1px,color:#fff
        `;
    }

    /**
     * Mask identifier for privacy
     * @param {string} identifier - Original identifier
     * @param {string} type - Type of identifier
     * @returns {string} - Masked identifier
     */
    maskIdentifier(identifier, type) {
        if (type === 'email') {
            const [local, domain] = identifier.split('@');
            return `${local.substring(0, 2)}***@${domain}`;
        } else if (type === 'phone') {
            return identifier.substring(0, 3) + '***' + identifier.slice(-2);
        }
        return '***';
    }

    /**
     * Classify platform type based on breach information
     * @param {string} name - Breach name
     * @param {string} domain - Domain
     * @param {string} description - Description
     * @returns {string} - Platform type
     */
    classifyPlatform(name, domain, description) {
        const text = `${name} ${domain} ${description}`.toLowerCase();
        
        if (text.includes('social') || text.includes('facebook') || text.includes('twitter') || text.includes('linkedin')) return 'social_media';
        if (text.includes('gmail') || text.includes('yahoo') || text.includes('email') || text.includes('mail')) return 'email_provider';
        if (text.includes('shop') || text.includes('amazon') || text.includes('ecommerce') || text.includes('retail')) return 'ecommerce';
        if (text.includes('game') || text.includes('gaming') || text.includes('xbox') || text.includes('steam')) return 'gaming';
        if (text.includes('dating') || text.includes('match') || text.includes('tinder')) return 'dating';
        if (text.includes('bank') || text.includes('financial') || text.includes('payment') || text.includes('credit')) return 'financial';
        if (text.includes('government') || text.includes('gov') || text.includes('official')) return 'government';
        if (text.includes('health') || text.includes('medical') || text.includes('hospital')) return 'healthcare';
        if (text.includes('education') || text.includes('university') || text.includes('school')) return 'education';
        if (text.includes('tech') || text.includes('software') || text.includes('app')) return 'technology';
        
        return 'unknown';
    }

    /**
     * Format platform name for display
     * @param {string} platformType - Platform type key
     * @returns {string} - Formatted name
     */
    formatPlatformName(platformType) {
        const names = {
            'social_media': 'Social Media',
            'email_provider': 'Email Provider',
            'ecommerce': 'E-commerce',
            'gaming': 'Gaming',
            'dating': 'Dating',
            'financial': 'Financial',
            'government': 'Government',
            'healthcare': 'Healthcare',
            'education': 'Education',
            'technology': 'Technology',
            'unknown': 'Other'
        };
        
        return names[platformType] || 'Unknown';
    }

    /**
     * Generate minimal visualization report for fallback
     * @param {string} identifier - User identifier
     * @param {string} type - 'email' or 'phone'
     * @returns {Object} - Minimal visualization package
     */
    generateMinimalVisualizationReport(identifier, type = 'email') {
        const maskedId = this.maskIdentifier(identifier, type);
        
        // Create minimal categorized data
        const minimalCategorized = {
            critical: [],
            high: [],
            medium: [],
            info: []
        };
        
        const minimalBreachData = {
            breaches: [],
            categorized: minimalCategorized,
            totalBreaches: 0
        };

        return {
            identifier: maskedId,
            type: type,
            summary: {
                totalBreaches: 0,
                riskDistribution: this.generateRiskDistributionChart(minimalCategorized)
            },
            visualizations: {
                flowchart: this.generateBreachFlowchart(minimalBreachData, identifier, type),
                networkGraph: { nodes: [], edges: [], metadata: { totalPlatforms: 0, totalBreaches: 0 } },
                timeline: { timeline: [], yearSummary: {}, chartData: { data: [] }, metadata: { totalEvents: 0 } },
                riskChart: this.generateRiskDistributionChart(minimalCategorized)
            },
            recommendations: [
                '✅ No data breaches found for your identifier',
                '🛡️ Continue following good security practices',
                '📊 Consider enabling monitoring for future protection'
            ],
            metadata: {
                generatedAt: new Date().toISOString(),
                version: '1.0.0',
                dataSource: 'minimal',
                note: 'No breach data found - minimal visualization provided'
            }
        };
    }

    /**
     * Create sample flowchart data when no real data exists
     * @param {string} identifier - User identifier
     * @param {string} type - 'email' or 'phone'
     * @returns {Object} - Sample categorized data
     */
    createSampleFlowchartData(identifier, type) {
        return {
            categorized: {
                critical: [],
                high: [],
                medium: [],
                info: [
                    {
                        Name: 'No Breaches Found',
                        Description: `No data breaches found for your ${type}`,
                        BreachDate: new Date().toISOString().split('T')[0],
                        PwnCount: 0,
                        RiskLevel: 'info'
                    }
                ]
            },
            totalBreaches: 1
        };
    }

    /**
     * Truncate text to specified length
     * @param {string} text - Text to truncate
     * @param {number} maxLength - Maximum length
     * @returns {string} - Truncated text
     */
    truncateText(text, maxLength) {
        if (!text) return '';
        return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
    }

    /**
     * Format large numbers for display
     * @param {number} num - Number to format
     * @returns {string} - Formatted number
     */
    formatNumber(num) {
        if (num >= 1000000000) return (num / 1000000000).toFixed(1) + 'B';
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return num.toString();
    }

    /**
     * Calculate visualization complexity
     * @param {number} totalBreaches - Number of breaches
     * @param {number} nodes - Number of nodes
     * @returns {string} - Complexity level
     */
    calculateComplexity(totalBreaches, nodes) {
        if (totalBreaches === 0) return 'none';
        if (totalBreaches <= 3 && nodes <= 10) return 'simple';
        if (totalBreaches <= 10 && nodes <= 25) return 'moderate';
        return 'complex';
    }

    /**
     * Calculate risk weight for edge thickness
     * @param {string} riskLevel - Risk level
     * @returns {number} - Weight value
     */
    calculateRiskWeight(riskLevel) {
        const weights = { critical: 4, high: 3, medium: 2, low: 1, info: 1 };
        return weights[riskLevel] || 2;
    }

    /**
     * Generate chart data for timeline
     * @param {Array} timelineData - Timeline data
     * @returns {Object} - Chart-ready data
     */
    generateChartData(timelineData) {
        const chartData = timelineData.map(item => ({
            x: item.date.getFullYear(),
            y: item.pwnCount || 0,
            label: item.name,
            risk: item.riskLevel
        }));

        return {
            data: chartData,
            xAxisLabel: 'Year',
            yAxisLabel: 'Accounts Affected',
            title: 'Data Breaches Over Time'
        };
    }

    /**
     * Generate recommendations based on visualization analysis
     * @param {Object} categorized - Categorized breaches
     * @returns {Array} - Recommendations
     */
    generateVisualizationRecommendations(categorized) {
        const recommendations = [];
        
        if (categorized.critical && categorized.critical.length > 0) {
            recommendations.push('🚨 Critical breaches detected - Immediate action required');
            recommendations.push('🔐 Change passwords on all affected services immediately');
        }
        
        if (categorized.high && categorized.high.length > 0) {
            recommendations.push('⚠️ High-risk breaches found - Review security settings');
        }
        
        const totalBreaches = Object.values(categorized).reduce((sum, arr) => sum + (arr?.length || 0), 0);
        
        if (totalBreaches > 5) {
            recommendations.push('📊 Multiple breaches detected - Consider identity monitoring');
            recommendations.push('🛡️ Enable 2FA on all important accounts');
        }
        
        if (totalBreaches === 0) {
            recommendations.push('✅ No breaches found - Continue good security practices');
        }

        return recommendations;
    }
}

module.exports = new VisualizationService();