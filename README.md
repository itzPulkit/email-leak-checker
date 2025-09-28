# 🔐 Email Leak Checker

A comprehensive email data breach checker that analyzes data leaks and categorizes them by risk level. This desktop-compatible web application helps users understand where their email data has been exposed and provides actionable security recommendations.

## ✨ Features

- **Comprehensive Email Analysis**: Check email addresses against multiple data breach databases
- **Risk Categorization**: Automatically categorizes breaches into Critical, High, and Info risk levels
- **Real-time Results**: Fast and responsive interface with loading indicators
- **Privacy-First**: No email storage - all checks are performed securely and privately
- **Desktop Compatible**: Optimized for desktop users with responsive design
- **Multiple Data Sources**: Integrates with Have I Been Pwned API and extensible for more sources
- **Detailed Breach Information**: Shows platform, date, data types compromised, and affected user count
- **Security Recommendations**: Provides specific action items based on risk level

## 🚀 Quick Start

### Prerequisites

- Node.js (version 16 or higher)
- npm (version 7 or higher)
- Have I Been Pwned API key (optional but recommended)

### Installation

1. **Clone or navigate to the project directory**:
   ```bash
   cd email-leak-checker
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables**:
   ```bash
   # Copy the example environment file
   copy .env.example .env
   
   # Edit .env file with your configuration
   notepad .env
   ```

4. **Configure your API key** (optional):
   - Get a free API key from [Have I Been Pwned](https://haveibeenpwned.com/API/Key)
   - Add it to your `.env` file: `HIBP_API_KEY=your_actual_api_key_here`

5. **Start the application**:
   ```bash
   npm start
   ```

6. **Open your browser** and visit: `http://localhost:3000`

## 📁 Project Structure

```
email-leak-checker/
├── public/                 # Frontend files
│   ├── index.html         # Main HTML page
│   ├── styles.css         # Styling
│   └── script.js          # Frontend JavaScript
├── api/                   # Backend API
│   ├── controllers/       # Request handlers
│   │   └── emailController.js
│   └── services/          # Business logic
│       ├── breachService.js
│       └── riskCategorizationService.js
├── config/                # Configuration files
├── src/                   # Additional source files
│   ├── components/        # Future React components
│   └── utils/             # Utility functions
├── server.js              # Main server file
├── package.json           # Dependencies and scripts
├── .env.example          # Environment variables template
├── .gitignore            # Git ignore file
└── README.md             # This file
```

## 🔧 Configuration

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | 3000 | Server port |
| `NODE_ENV` | No | development | Environment mode |
| `HIBP_API_KEY` | No | - | Have I Been Pwned API key |
| `FRONTEND_URL` | No | http://localhost:3000 | Frontend URL for CORS |

### API Key Setup

To get full functionality with real breach data:

1. Visit [Have I Been Pwned API](https://haveibeenpwned.com/API/Key)
2. Purchase an API key (supports the service)
3. Add it to your `.env` file
4. Restart the application

> **Note**: Without an API key, the application will use sample data for demonstration purposes.

## 🎯 Usage

### Basic Usage

1. **Enter Email**: Type any email address in the search box
2. **Click Check**: Press the "Check Email" button
3. **View Results**: See categorized results with detailed information

### Understanding Results

#### Risk Levels

- **🚨 Critical Risk**: Contains passwords, financial data, or other highly sensitive information
- **🔶 High Risk**: Contains personal information like phone numbers, addresses, or dates of birth
- **ℹ️ Info Only**: Contains basic information like usernames or email addresses

#### Breach Information

Each breach shows:
- **Platform Name**: The service or website that was breached
- **Breach Date**: When the breach occurred
- **Description**: Details about what happened
- **Data Types**: What types of data were compromised
- **User Count**: How many accounts were affected

## 🔒 Security Features

- **Rate Limiting**: Prevents API abuse with configurable limits
- **Input Validation**: Validates email format and sanitizes inputs
- **CORS Protection**: Configurable cross-origin resource sharing
- **Helmet Security**: Security headers for protection against common vulnerabilities
- **No Data Storage**: Emails are not logged or stored anywhere
- **Privacy Masking**: Responses partially mask the queried email address

## 🛠️ Development

### Available Scripts

```bash
# Start production server
npm start

# Start development server with auto-reload
npm run dev

# Run tests
npm test

# Run tests in watch mode
npm test:watch

# Lint code
npm run lint

# Fix linting issues
npm run lint:fix

# Format code with Prettier
npm run format

# Setup project (install + create .env)
npm run setup
```

### Development Workflow

1. **Make changes** to the code
2. **Use `npm run dev`** for auto-reload during development
3. **Run `npm test`** to ensure tests pass
4. **Run `npm run lint`** to check code style
5. **Commit changes** with descriptive messages

### Adding New Data Sources

To add new breach data sources:

1. **Extend the `breachService.js`**:
   ```javascript
   async checkNewSource(email) {
       // Implementation for new source
   }
   ```

2. **Update the `checkAllSources` method**:
   ```javascript
   const results = await Promise.allSettled([
       this.checkHaveIBeenPwned(email),
       this.checkLocalDatabase(email),
       this.checkNewSource(email), // Add here
   ]);
   ```

3. **Add source configuration**:
   ```javascript
   this.sources = {
       // existing sources...
       newsource: {
           name: 'New Source',
           active: true,
           baseUrl: 'https://api.newsource.com',
           requiresApiKey: false,
           rateLimit: 1000
       }
   };
   ```

## 📊 API Documentation

### POST /api/check-email

Check an email address for data breaches.

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "email": "use***@example.com",
  "totalBreaches": 2,
  "breaches": [...],
  "categorized": {
    "critical": [...],
    "high": [...],
    "info": [...]
  },
  "timestamp": "2025-01-01T00:00:00.000Z",
  "sources": [...]
}
```

**Error Responses:**
- `400`: Invalid email format
- `429`: Rate limit exceeded
- `500`: Server error

### GET /api/health

Check server health status.

**Response:**
```json
{
  "status": "OK",
  "timestamp": "2025-01-01T00:00:00.000Z",
  "version": "1.0.0"
}
```

## 🐛 Troubleshooting

### Common Issues

1. **API Key Issues**:
   - Verify your HIBP API key is correct
   - Check that the key hasn't expired
   - Ensure you're not exceeding rate limits

2. **Port Already in Use**:
   ```bash
   # Change port in .env file
   PORT=3001
   ```

3. **CORS Errors**:
   - Check `FRONTEND_URL` in `.env`
   - Ensure it matches your browser URL

4. **Dependencies Issues**:
   ```bash
   # Clear npm cache and reinstall
   rm -rf node_modules
   npm install
   ```

### Debug Mode

Enable debug logging by setting:
```bash
NODE_ENV=development
LOG_LEVEL=debug
```

## 🤝 Contributing

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Make your changes** and add tests
4. **Run the test suite**: `npm test`
5. **Commit your changes**: `git commit -m 'Add amazing feature'`
6. **Push to the branch**: `git push origin feature/amazing-feature`
7. **Open a Pull Request**

### Code Style

- Follow the existing code style
- Use meaningful variable names
- Add comments for complex logic
- Write tests for new features

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Have I Been Pwned](https://haveibeenpwned.com/) for providing breach data
- [Troy Hunt](https://www.troyhunt.com/) for creating Have I Been Pwned
- The cybersecurity community for raising awareness about data breaches

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/email-leak-checker/issues)
- **Documentation**: This README file
- **Security Issues**: Please report privately to [security@yourwebsite.com]

## 🔄 Changelog

### Version 1.0.0
- Initial release
- Email breach checking functionality
- Risk categorization system
- Responsive web interface
- Have I Been Pwned integration
- Rate limiting and security features

---

**⚠️ Disclaimer**: This tool is for educational and security awareness purposes. Always verify results with official sources and take appropriate security measures to protect your accounts.