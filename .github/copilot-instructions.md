# 教會點名暨會友關懷系統 - AI Agent Instructions

## Architecture Overview

This is a **Google Apps Script Web Application** with a serverless architecture:
- **Backend**: `code.js` - Google Apps Script (JavaScript ES6)
- **Frontend**: `index.html` - Single-page HTML with embedded JavaScript
- **Database**: Google Sheets with 5 worksheets (會友資料, 使用者管理, 聚會設定, 點名總紀錄, 系統日誌)
- **Deployment**: Via Google Apps Script Web App (executeAs: USER_DEPLOYING)

## Critical Architecture Patterns

### 1. Google Sheets as Database
All data operations use `SpreadsheetApp` API with global sheet constants:
```javascript
const MEMBER_SHEET = ss.getSheetByName('會友資料');
const USER_SHEET = ss.getSheetByName('使用者管理');
```
**Key Pattern**: All data is row-based arrays. Convert to objects using header mapping:
```javascript
const headers = data.shift(); // First row is always headers
const objects = data.map(row => {
  let obj = {};
  headers.forEach((header, i) => obj[header] = row[i] || '');
  return obj;
});
```

### 2. Frontend-Backend Communication
Uses `google.script.run` API - **critical constraints**:
- Cannot pass complex objects from frontend to backend (serialization issues)
- All backend functions called from frontend must be **parameter-free or use simple types**
- Use `.withSuccessHandler()` and `.withFailureHandler()` for async responses
- **Always return arrays `[]` instead of `null`** to avoid frontend errors

**Example Pattern** (from resolved bug):
```javascript
// ❌ BAD: Passing user object from frontend
google.script.run.getMembers(currentUser);

// ✅ GOOD: Backend re-fetches user internally
function getMembers() {
  const userInfo = getUserInfo(); // Get user on backend
  // ... rest of logic
}
```

### 3. Role-Based Access Control (RBAC)
Three roles with cascading permissions:
- **管理員** (Admin): Full access to all features
- **牧者** (Pastor): Read access to members + reports
- **小組長** (Group Leader): Filtered access to their group only

**Implementation Pattern**:
```javascript
function getUserInfo() {
  const email = Session.getActiveUser().getEmail();
  // Lookup in USER_SHEET
  // Falls back to default admin if not found (for testing)
}
```

## Development Workflow

### Local Development with `clasp`
```bash
clasp push          # Deploy to Apps Script
clasp pull          # Pull from Apps Script
clasp logs          # View execution logs
```

### Testing
- **Unit Testing**: Use `testGetMembers()`, `compareGetters()` diagnostic functions
- **Integration Testing**: Use "Test deployments" in Apps Script editor (no formal deployment needed)
- **Logging**: Extensive `Logger.log()` in backend; `console.log()` in frontend

### Debugging Common Issues

#### Issue: Frontend receives `null` instead of array
**Cause**: Cross-origin communication failure or complex object passing
**Solution**: 
1. Ensure backend functions don't accept frontend-passed objects
2. Always return `[]` instead of `null`
3. Add defensive checks: `if (!array || !Array.isArray(array)) return [];`

#### Issue: "工作表不存在" (Sheet not found)
**Solution**: Run diagnostic functions:
```javascript
logAllSheetNames()  // Check exact sheet names
checkSheets()       // Verify all sheets accessible
```

## Key Files and Responsibilities

### `code.js` (Backend - ~700 lines)
- **Global Setup**: Lines 15-40 - Sheet constants and diagnostic functions
- **doGet()**: Line 48 - Entry point, renders HTML with XFrame options
- **getUserInfo()**: Line 74 - RBAC authentication (with fallback to admin)
- **getMembers()**: Line 155 - Most complex function with extensive error handling
- **getEvents()**: Line 415 - Simpler pattern, use as reference for data fetching
- **saveAttendance()**: Line 480 - Transaction pattern for attendance records
- **Diagnostic Functions**: Lines 650+ - `testGetMembers()`, `compareGetters()`

### `index.html` (Frontend - ~788 lines)
- **Style**: Lines 13-53 - Tailwind CSS + custom animations
- **Views**: Lines 85-174 - 4 main views (attendance, members, reports, settings)
- **Modals**: Lines 178-224 - CRUD forms for members and events
- **JavaScript**: Lines 227-788 - Event handling and `google.script.run` calls
  - Lines 227-280: Initialization and user authentication
  - Lines 360-450: Attendance feature
  - Lines 453-520: Members management (most debugged section)
  - Lines 640-730: Event management (admin only)

## Project-Specific Conventions

### Date Handling
```javascript
// Backend: Convert Date objects to strings
if (row[i] instanceof Date) {
  member[header] = Utilities.formatDate(row[i], Session.getScriptTimeZone(), "yyyy-MM-dd");
}

// Frontend: Use native date inputs
document.getElementById('attendance-date').valueAsDate = new Date();
```

### Error Handling Pattern
**Always defensive with multiple fallback layers**:
```javascript
function dataFetch() {
  let result = []; // Default to empty array
  try {
    if (!SHEET) return [];
    let data = SHEET.getDataRange().getValues();
    if (!data || data.length === 0) return [];
    // ... process data
    return Array.isArray(result) ? result : [];
  } catch (e) {
    log('ERROR', 'functionName', e.toString());
    return []; // Never return null
  }
  return result; // Final safety net
}
```

### Logging Pattern
- **Backend**: Use `log()` function to write to 系統日誌 sheet + `Logger.log()` for execution logs
- **Frontend**: Use `console.log()` with emoji prefixes (🔍, ✅, ❌) for visibility
- **Debug Mode**: Toggle verbose logging with step-by-step emojis (1️⃣, 2️⃣, etc.)

## External Dependencies

- **Tailwind CSS**: CDN (https://cdn.tailwindcss.com) - No build step needed
- **Font Awesome 6.5.1**: CDN for icons
- **Google Apps Script APIs**: `SpreadsheetApp`, `Session`, `HtmlService`, `Utilities`

## Deployment Checklist

1. Ensure all 5 worksheets exist with correct names (Chinese characters, no spaces)
2. Add yourself to "使用者管理" with "管理員" role
3. Set `appsscript.json` webapp settings: `executeAs: "USER_DEPLOYING"`, `access: "ANYONE"`
4. Deploy → New Deployment → Web App
5. Authorize all permissions (Sheets read/write, user email)
6. Test with "Test deployments" before production deployment

## Common Gotchas

1. **`<base target="_top">` breaks communication** - Remove or comment out this line in HTML
2. **Multiple function definitions** - Check for duplicate function names (earlier bug had 2x `getMembers`)
3. **Chinese worksheet names** - Must be exact match: `會友資料` not `會友 資料` (no space)
4. **Date format inconsistency** - Backend uses ISO strings, frontend uses Date objects
5. **Modal z-index** - Modals use `z-50`, loading overlay uses `z-9999`

---

**Version**: 1.7 (2025-11-06)  
**Last Updated**: After resolving frontend-backend null communication bug
