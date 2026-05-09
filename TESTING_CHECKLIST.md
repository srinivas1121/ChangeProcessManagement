# Approval Type Refactor - Quick Testing Checklist

## ✅ Pre-Deployment Validation

### Build Status
- [x] Solution builds successfully (0 errors)
- [x] No unused function warnings
- [x] All approval field references updated

---

## 🔍 Critical Payload Validation

### Before ANY Production Deployment - VERIFY:

**Open Browser Console and paste this BEFORE submitting a change request:**

```javascript
// Payload Inspector
const originalFetch = window.fetch;
window.fetch = function(...args) {
    if (args[0].includes('/api/tickets/create')) {
        const payload = JSON.parse(args[1].body);
        console.log('=== ZENDESK PAYLOAD INSPECTION ===');
        console.log('Full Payload:', JSON.stringify(payload, null, 2));
        
        // Check for OLD fields (MUST NOT be present)
        const hasEltField = payload.custom_fields?.some(f => f.id === 51245621241107);
        const hasCcbField = payload.custom_fields?.some(f => f.id === 51245655927571);
        
        // Check for NEW field (MUST be present)
        const approvalField = payload.custom_fields?.find(f => f.id === 50040444965779);
        
        console.log('\n=== VALIDATION RESULTS ===');
        console.log(hasEltField ? '❌ FAIL: Old ELT field (51245621241107) found!' : '✅ PASS: Old ELT field removed');
        console.log(hasCcbField ? '❌ FAIL: Old CCB field (51245655927571) found!' : '✅ PASS: Old CCB field removed');
        console.log(approvalField ? `✅ PASS: Approval Type field present with value: ${JSON.stringify(approvalField.value)}` : '❌ FAIL: Approval Type field missing!');
        
        if (hasEltField || hasCcbField || !approvalField) {
            console.error('\n🚨 CRITICAL: DO NOT PROCEED - Payload validation failed!');
            alert('STOP: Payload validation failed. Check console.');
        } else {
            console.log('\n✅ ALL CHECKS PASSED - Payload is correct');
        }
    }
    return originalFetch.apply(this, args);
};
console.log('✅ Payload inspector installed. Submit a change request to validate.');
```

---

## 🧪 Test Scenarios (Run in Order)

### Test 1: Product - Lead Time Met ✅
1. Change Type: **Product**
2. Deployment Type: **Major**
3. Deployment Date: **3+ weeks in future**
4. Submit

**Expected Frontend Payload:**
```json
{
  "ApprovalType": ["CCB Approval"]
}
```

**Expected Zendesk Payload:**
```json
{
  "id": 50040444965779,
  "value": ["CCB Approval"]
}
```

**Validation:**
- [ ] Frontend sends `ApprovalType` (singular, not plural)
- [ ] Value is array: `["CCB Approval"]`
- [ ] Field 50040444965779 present in Zendesk payload
- [ ] NO fields 51245621241107 or 51245655927571

---

### Test 2: Product - Lead Time NOT Met ⚠️
1. Change Type: **Product**
2. Deployment Type: **Major**
3. Deployment Date: **Less than 3 weeks in future**
4. Submit

**Expected Frontend Payload:**
```json
{
  "ApprovalType": ["CCB Approval", "ELT Approval"]
}
```

**Expected Zendesk Payload:**
```json
{
  "id": 50040444965779,
  "value": ["CCB Approval", "ELT Approval"]
}
```

**Validation:**
- [ ] Frontend sends `ApprovalType` (singular) with 2 values
- [ ] Value is array: `["CCB Approval", "ELT Approval"]`
- [ ] Field 50040444965779 present in Zendesk payload
- [ ] NO fields 51245621241107 or 51245655927571

---

### Test 3: Product - Hotfix 🚨
1. Change Type: **Product**
2. Deployment Type: **Hotfix**
3. Deployment Date: **Any date**
4. Submit

**Expected Payload:**
```json
{
  "id": 50040444965779,
  "value": ["CCB Approval", "ELT Approval"]
}
```

**Validation:**
- [ ] Field 50040444965779 present
- [ ] Value is array: `["CCB Approval", "ELT Approval"]`
- [ ] NO fields 51245621241107 or 51245655927571

---

### Test 4: Project - CCB Approval 📋
1. Change Type: **Project**
2. Workflow: Complete to reach **"Full CCB Approval Required"**
3. Submit

**Expected Payload:**
```json
{
  "id": 50040444965779,
  "value": ["CCB Approval"]
}
```

**Validation:**
- [ ] Field 50040444965779 present
- [ ] Value is array: `["CCB Approval"]`
- [ ] NO fields 51245621241107 or 51245655927571

---

### Test 5: Project - CCB Request 📝
1. Change Type: **Project**
2. Workflow: Complete to reach **"Create CCB Request (No Approval Required)"**
3. Submit

**Expected Payload:**
```json
{
  "id": 50040444965779,
  "value": ["CCB Request"]
}
```

**Validation:**
- [ ] Field 50040444965779 present
- [ ] Value is array: `["CCB Request"]`
- [ ] NO fields 51245621241107 or 51245655927571

---

## 🔴 STOP CONDITIONS

**DO NOT DEPLOY TO PRODUCTION IF:**

1. ❌ Old field IDs (51245621241107 or 51245655927571) appear in ANY payload
2. ❌ New field ID (50040444965779) is missing from payload
3. ❌ Approval Type value is NOT an array
4. ❌ Multiple approvals don't persist in Zendesk
5. ❌ Any test scenario fails validation

---

## ✅ GO/NO-GO Decision

### All checks must pass:
- [ ] All 5 test scenarios validated
- [ ] Payload inspector shows ✅ for all tests
- [ ] Zendesk tickets created successfully
- [ ] Request Summary displays correct approvals
- [ ] Edit/Clone flows work correctly
- [ ] No old field IDs in server logs

**Sign-off:**
- [ ] Developer: _______________
- [ ] QA: _______________
- [ ] Date: _______________

---

## 🆘 Rollback Procedure

If ANY validation fails:

1. **Stop deployment immediately**
2. **Revert commits:**
   - TicketsController.cs
   - change-request.js
3. **Notify team**
4. **Review logs and debug**
5. **Re-test before retry**

---

## 📞 Support

**Issues?** Check:
1. Browser console for payload validation
2. Server logs for field IDs
3. Zendesk ticket custom fields
4. APPROVAL_TYPE_REFACTOR_SUMMARY.md for details

**Status**: Ready for Testing ✅
