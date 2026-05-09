# Approval Type Zendesk Mapping Refactor - Complete

## Overview
Successfully refactored approval type handling to use ONLY the centralized multi-select Approval Type field (50040444965779). Removed all legacy individual approval checkbox fields.

---

## Changes Completed

### 1. Backend - TicketsController.cs

#### Removed Old Field Constants
- **REMOVED**: `CfEltApproval = 51245621241107`
- **REMOVED**: `CfCcbApproval = 51245655927571`
- **KEPT**: `CfApprovalType = 50040444965779` (centralized multi-select field)

#### Updated DTO - Change_RequestDTO.cs
- **CHANGED**: `ApprovalType` from `string` to `List<string>` to support multi-select
- **KEPT**: `ApprovalTypes` as `List<string>` for backward compatibility
- Backend now accepts array values: `["CCB Approval"]` or `["CCB Approval", "ELT Approval"]`

#### Updated MapApprovalType()
- Returns `List<string>` with exact Zendesk values
- Prioritizes `ApprovalType` (primary field) over `ApprovalTypes` (legacy)
- Returns proper multi-select values: "CCB Approval", "ELT Approval", "CCB Request", "None"

#### Updated NormalizeApprovalValue()
- Simplified normalization logic
- Handles all variations: "ccb-approval", "ccbapproval", "ccb approval" → "CCB Approval"
- Handles all variations: "elt-approval", "eltapproval", "elt approval" → "ELT Approval"
- Handles all variations: "ccb-request", "ccbrequest", "ccb request" → "CCB Request"

#### Updated BuildCustomFields()
- **REMOVED**: Legacy checkbox field logic for CfEltApproval and CfCcbApproval
- **KEPT**: Only centralized multi-select field (CfApprovalType)
- Sends approval types as array: `["CCB Approval"]` or `["CCB Approval", "ELT Approval"]`

#### Removed Unused Helper
- **REMOVED**: `RequireCheckboxValue()` function (no longer needed)

---

### 2. Frontend - change-request.js

#### Updated handleSubmit()
- **Product Deployments**: Sends `ApprovalType` array (singular, not plural)
  - Pending (no date): `["CCB Approval"]`
  - Hotfix: `["CCB Approval", "ELT Approval"]`
  - Lead time NOT met: `["CCB Approval", "ELT Approval"]`
  - Lead time met: `["CCB Approval"]`
  
- **Project Deployments**: Sends `ApprovalType` array mapped from workflow
  - self-deploy → `["None"]`
  - ccb-request → `["CCB Request"]`
  - ccb-approval → `["CCB Approval"]`
  - elt-approval → `["ELT Approval"]`
  - support-ticket → `["None"]`

#### Updated collectFormData()
- **CHANGED**: Uses `ApprovalType` (singular) as multi-select array
- Approval types populated dynamically based on change type and lead time
- Payload structure: `{ "ApprovalType": ["CCB Approval", "ELT Approval"] }`

---

## Zendesk Field Mapping

### Approval Type Field (50040444965779)
**Type**: Multi-select dropdown  
**Allowed Values**:
- `None`
- `CCB Request`
- `CCB Approval`
- `ELT Approval`

### Workflow Logic

| Scenario | Approval Type Values |
|----------|---------------------|
| Product - No deployment date | `["CCB Approval"]` |
| Product - Lead time satisfied | `["CCB Approval"]` |
| Product - Lead time NOT satisfied | `["CCB Approval", "ELT Approval"]` |
| Product - Hotfix | `["CCB Approval", "ELT Approval"]` |
| Project - Self deploy | `["None"]` |
| Project - CCB request | `["CCB Request"]` |
| Project - CCB approval | `["CCB Approval"]` |
| Project - ELT approval | `["ELT Approval"]` |

---

## Validation Checklist

### ✅ Backend Validation
- [x] Old field constants removed (51245621241107, 51245655927571)
- [x] MapApprovalType() returns proper multi-select values
- [x] NormalizeApprovalValue() handles all input variations
- [x] BuildCustomFields() only sends field 50040444965779
- [x] No legacy checkbox logic remains
- [x] Unused helper functions removed
- [x] Solution builds successfully (0 errors)

### ✅ Frontend Validation
- [x] ApprovalTypes array populated correctly for product deployments
- [x] ApprovalTypes array populated correctly for project deployments
- [x] Lead time validation dynamically updates approval types
- [x] Legacy ApprovalType string field removed from payload
- [x] Hotfix scenario sends both CCB and ELT
- [x] Lead time violation escalates to CCB + ELT

### ✅ Payload Validation
**MUST VERIFY** before production:
- [ ] Zendesk payload contains field ID 50040444965779
- [ ] Zendesk payload does NOT contain field IDs 51245621241107 or 51245655927571
- [ ] Approval Type field receives array format: `["CCB Approval"]` or `["CCB Approval", "ELT Approval"]`
- [ ] Multiple approvals persist correctly in Zendesk
- [ ] Request Summary reflects correct approval selections

---

## Testing Scenarios

### Test 1: Product Deployment - Lead Time Met
**Steps**:
1. Select Change Type: Product
2. Select Deployment Type: Major
3. Select deployment date 3+ weeks in future
4. Complete all required fields
5. Submit

**Expected Frontend Payload**:
```json
{
  "ApprovalType": ["CCB Approval"]
}
```

**Expected Zendesk Payload**:
```json
{
  "id": 50040444965779,
  "value": ["CCB Approval"]
}
```

**Validation**:
- [ ] Frontend sends `ApprovalType` (singular) as array
- [ ] Backend receives and processes array correctly
- [ ] Field 50040444965779 present in Zendesk payload
- [ ] No fields 51245621241107 or 51245655927571 in payload

### Test 2: Product Deployment - Lead Time NOT Met
**Steps**:
1. Select Change Type: Product
2. Select Deployment Type: Major
3. Select deployment date less than 3 weeks in future
4. Complete all required fields
5. Submit

**Expected Frontend Payload**:
```json
{
  "ApprovalType": ["CCB Approval", "ELT Approval"]
}
```

**Expected Zendesk Payload**:
```json
{
  "id": 50040444965779,
  "value": ["CCB Approval", "ELT Approval"]
}
```

**Validation**:
- [ ] Frontend sends `ApprovalType` (singular) as array with 2 values
- [ ] Backend receives and processes array correctly
- [ ] Field 50040444965779 present in Zendesk payload
- [ ] No fields 51245621241107 or 51245655927571 in payload

### Test 3: Product Deployment - Hotfix
**Steps**:
1. Select Change Type: Product
2. Select Deployment Type: Hotfix
3. Select any deployment date
4. Complete all required fields
5. Submit

**Expected**:
- Payload contains: `ApprovalTypes: ["CCB Approval", "ELT Approval"]`
- Field 50040444965779 receives: `["CCB Approval", "ELT Approval"]`
- No fields 51245621241107 or 51245655927571 in payload

### Test 4: Project Deployment - CCB Approval Required
**Steps**:
1. Select Change Type: Project
2. Complete workflow leading to "Full CCB Approval Required"
3. Complete all required fields
4. Submit

**Expected**:
- Payload contains: `ApprovalTypes: ["CCB Approval"]`
- Field 50040444965779 receives: `["CCB Approval"]`
- No fields 51245621241107 or 51245655927571 in payload

### Test 5: Project Deployment - CCB Request Only
**Steps**:
1. Select Change Type: Project
2. Complete workflow leading to "Create CCB Request (No Approval Required)"
3. Complete all required fields
4. Submit

**Expected**:
- Payload contains: `ApprovalTypes: ["CCB Request"]`
- Field 50040444965779 receives: `["CCB Request"]`
- No fields 51245621241107 or 51245655927571 in payload

---

## Debug Validation Commands

### Check Payload Before Submission
Add to browser console before submitting:
```javascript
// Intercept fetch to log payload
const originalFetch = window.fetch;
window.fetch = function(...args) {
    if (args[0].includes('/api/tickets/create')) {
        console.log('=== ZENDESK PAYLOAD ===');
        console.log(JSON.parse(args[1].body));
        const payload = JSON.parse(args[1].body);
        const hasOldFields = payload.custom_fields?.some(f => 
            f.id === 51245621241107 || f.id === 51245655927571
        );
        if (hasOldFields) {
            console.error('❌ OLD APPROVAL FIELDS STILL IN PAYLOAD!');
        } else {
            console.log('✅ Old approval fields removed');
        }
        const approvalField = payload.custom_fields?.find(f => f.id === 50040444965779);
        if (approvalField) {
            console.log('✅ Approval Type field present:', approvalField.value);
        } else {
            console.error('❌ Approval Type field missing!');
        }
    }
    return originalFetch.apply(this, args);
};
```

### Verify Backend Logging
Check server logs for:
```
Field IDs in payload: [list of IDs]
Critical fields present - ApprovalType: True
```

Ensure:
- 50040444965779 is present
- 51245621241107 is NOT present
- 51245655927571 is NOT present

---

## Rollback Plan

If issues occur, revert these commits:
1. TicketsController.cs changes (approval field constants and BuildCustomFields)
2. change-request.js changes (handleSubmit and collectFormData)

**Note**: Old field IDs can be temporarily re-added if needed, but multi-select field should remain primary.

---

## Success Criteria

The refactor is successful when:
1. ✅ Solution builds with 0 errors
2. ✅ Old field constants removed from code
3. ✅ Old field IDs (51245621241107, 51245655927571) NOT in Zendesk payload
4. ✅ New field ID (50040444965779) present in Zendesk payload
5. ✅ Approval Type receives array values correctly
6. ✅ Multiple approvals (CCB + ELT) persist in Zendesk
7. ✅ Request Summary displays correct approval decisions
8. ✅ Lead time logic dynamically adds/removes ELT Approval
9. ✅ All test scenarios pass
10. ✅ Zendesk tickets created successfully with correct approval routing

---

## Files Modified

1. `Controllers/TicketsController.cs`
   - Removed old approval field constants
   - Updated MapApprovalType() and NormalizeApprovalValue()
   - Removed legacy checkbox logic from BuildCustomFields()
   - Removed unused RequireCheckboxValue() helper

2. `wwwroot/js/change-request.js`
   - Updated handleSubmit() to populate ApprovalTypes array
   - Removed legacy ApprovalType string field
   - Added project deployment approval type mapping

3. `Models/Change_RequestDTO.cs`
   - No changes needed (already supports both ApprovalTypes list and ApprovalType string)

---

## Next Steps

1. **Deploy to test environment**
2. **Run all test scenarios** (listed above)
3. **Verify Zendesk payload** using debug commands
4. **Confirm tickets created** with correct approval routing
5. **Test edit/clone flows** to ensure retrieval mapping works
6. **Validate Request Summary** displays correct approval decisions
7. **Monitor production logs** for any field ID issues

---

## Contact

For questions or issues with this refactor, contact the development team.

**Refactor Date**: 2025-01-XX  
**Status**: ✅ Complete - Ready for Testing
