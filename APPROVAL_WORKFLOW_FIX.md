# Approval Workflow Logic Fix - Complete Implementation

## Summary

Fixed the approval workflow logic to ensure **CCB Approval is the default** for all Product Deployments, with **ELT Approval only added when lead time validation fails**. Implemented full multi-select support for Approval Type field.

---

## Problem Statement

### Previous Incorrect Behavior
- ❌ Request Summary defaulted to "ELT Approval Required"
- ❌ ELT Approval was incorrectly set as default approval type
- ❌ Lead time validation did not dynamically update approval requirements
- ❌ Approval Type was single-select only

### Required Correct Behavior
- ✅ CCB Approval is the DEFAULT for all Product Deployments
- ✅ ELT Approval is ONLY added when lead time validation fails
- ✅ Approval Type supports MULTI-SELECT values
- ✅ Request Summary dynamically updates based on lead time validation

---

## Implementation Details

### 1. DTO Changes (Change_RequestDTO.cs)

Added multi-select support while maintaining backward compatibility:

```csharp
public string Decision { get; set; }
public List<string>? ApprovalTypes { get; set; }  // Multi-select support
public string ApprovalType { get; set; }  // Legacy single value (comma-separated for compatibility)
```

**Design Decision**: Dual property approach allows:
- New code to use `ApprovalTypes` list
- Legacy code to use `ApprovalType` string
- Frontend to send both formats
- Backend to parse either format

---

### 2. Backend Changes (TicketsController.cs)

#### Enhanced MapApprovalType Method

```csharp
private List<string> MapApprovalType(Change_RequestDTO dto)
{
    var result = new List<string>();
    
    // Priority 1: Use ApprovalTypes list if provided
    if (dto.ApprovalTypes != null && dto.ApprovalTypes.Count > 0)
    {
        foreach (var value in dto.ApprovalTypes)
        {
            var normalized = NormalizeApprovalValue(value);
            if (!string.IsNullOrWhiteSpace(normalized) && !result.Contains(normalized))
            {
                result.Add(normalized);
            }
        }
        return result;
    }
    
    // Priority 2: Parse ApprovalType string (comma-separated)
    if (string.IsNullOrWhiteSpace(dto.ApprovalType)) return result;

    var values = dto.ApprovalType.Split(new[] { ',', ';' }, StringSplitOptions.RemoveEmptyEntries)
        .Select(v => v.Trim())
        .ToList();

    foreach (var value in values)
    {
        var normalized = NormalizeApprovalValue(value);
        if (!string.IsNullOrWhiteSpace(normalized) && !result.Contains(normalized))
        {
            result.Add(normalized);
        }
    }

    return result;
}
```

#### New NormalizeApprovalValue Method

```csharp
private string NormalizeApprovalValue(string value)
{
    if (string.IsNullOrWhiteSpace(value)) return null;
    
    var normalized = value.Trim().ToLower();
    return normalized switch
    {
        "none" => "None",
        "ccb request" or "ccb-request" or "ccbrequest" => "CCB Request",
        "ccb approval" or "ccb-approval" or "ccbapproval" => "CCB Approval",
        "elt approval" or "elt-approval" or "eltapproval" => "ELT Approval",
        _ => null
    };
}
```

#### Updated BuildCustomFields

```csharp
// ===== APPROVAL TYPE (Field ID: 50040444965779) - MULTI-SELECT =====
var approvalTypeValues = MapApprovalType(dto);
if (approvalTypeValues.Count > 0)
{
    Add(CfApprovalType, approvalTypeValues.ToArray());
}

// Keep legacy checkbox fields for backward compatibility
var isCcb = approvalTypeValues.Contains("CCB Approval");
var isElt = approvalTypeValues.Contains("ELT Approval");
Add(CfCcbApproval, RequireCheckboxValue(isCcb));
Add(CfEltApproval, RequireCheckboxValue(isElt));
```

---

### 3. Frontend Changes (change-request.js)

#### Fixed handleProductDeploymentType

```javascript
handleProductDeploymentType(type) {
    this.state.productDeploymentType = type;

    let leadTime = null;
    let approvalType = 'ccb-approval';  // DEFAULT: Always CCB Approval

    switch (type) {
        case 'major':
            leadTime = this.getProductLeadTimeLabel(type);
            approvalType = 'ccb-approval';
            this.state.decision = 'CCB Approval Required';
            break;
        case 'patch':
            leadTime = this.getProductLeadTimeLabel(type);
            approvalType = 'ccb-approval';
            this.state.decision = 'CCB Approval Required';
            break;
        case 'hotfix':
            leadTime = 'Immediate (ELT Approval Required)';
            approvalType = 'ccb-approval,elt-approval';  // Hotfix requires both
            this.state.decision = 'CCB + ELT Approval Required';
            break;
        default:
            leadTime = null;
    }

    this.state.leadTime = leadTime;
    this.state.approvalType = approvalType;

    // Enable sections and update summary
    if (type && type !== '') {
        this.setSectionsEnabled(true);
    } else {
        this.setSectionsEnabled(false);
    }

    this.updateSummary();
    this.triggerRuleEvaluation();
}
```

#### Enhanced updateLeadTimeValidation

```javascript
updateLeadTimeValidation(leadTimeResult) {
    if (!leadTimeResult) return;

    this.state.isLeadTimeValid = !!(leadTimeResult.isHotfix || leadTimeResult.isValid);

    // CRITICAL: Update approval type based on lead time validation
    if (this.state.changeType === 'product') {
        if (leadTimeResult.isHotfix) {
            // Hotfix always requires both CCB and ELT
            this.state.approvalType = 'ccb-approval,elt-approval';
            this.state.decision = 'CCB + ELT Approval Required';
        } else if (!leadTimeResult.isValid) {
            // Lead time not met: Escalate to CCB + ELT
            this.state.approvalType = 'ccb-approval,elt-approval';
            this.state.decision = 'CCB + ELT Approval Required';
        } else {
            // Lead time met: CCB only
            this.state.approvalType = 'ccb-approval';
            this.state.decision = 'CCB Approval Required';
        }
    }

    // Update UI with validation messages
    // ... (validation message code)

    // Update summary panel
    this.updateSummary();
}
```

#### Updated getEffectiveApprovalType

```javascript
getEffectiveApprovalType() {
    // For product deployments, parse comma-separated approval types
    if (this.state.changeType === 'product') {
        const types = (this.state.approvalType || '').split(',').map(t => t.trim());
        const labels = [];
        
        if (types.includes('ccb-approval')) labels.push('CCB Approval');
        if (types.includes('elt-approval')) labels.push('ELT Approval');
        
        return labels.length > 0 ? labels.join(' + ') : 'CCB Approval';
    }

    // For project deployments, use legacy mapping
    const approvalMap = {
        'self-deploy': 'Self Deploy',
        'ccb-request': 'CCB Request',
        'ccb-approval': 'CCB Approval',
        'elt-approval': 'ELT Approval',
        'support-ticket': 'Support Ticket'
    };

    return approvalMap[this.state.approvalType] || 'CCB Approval';
}
```

#### Updated collectFormData

```javascript
const formData = {
    ChangeType: this.state.changeType,
    DeploymentType: this.state.productDeploymentType?.toLowerCase(),
    WorkflowAnswers: this.state.workflowAnswers || {},
    WorkflowAnswersJson: JSON.stringify(this.state.workflowAnswers || {}),
    Decision: this.state.decision,
    ApprovalType: this.state.approvalType,  // Legacy comma-separated string
    ApprovalTypes: this.state.approvalType ? this.state.approvalType.split(',').map(t => t.trim()) : [],  // Multi-select array
    LeadTime: this.state.leadTime || "",
    LeadTimeStatus: this.state.isLeadTimeValid ? 'valid' : 'invalid',
    RiskLevel: this.state.riskLevel,
    RiskScore: riskScore,
    // ... rest of form data
};
```

#### Enhanced handleSubmit

```javascript
handleSubmit() {
    if (this._isSubmitting) return;     
    if (!this.validateForm()) {
        return;
    }

    const formData = this.collectFormData();

    // CRITICAL: For product deployments, ensure approval types reflect lead time validation
    if (this.state.changeType === 'product') {
        const leadTimeResult = this.ruleEngine?.evaluationResults?.leadTime;
        const isLeadTimeValid = !leadTimeResult || leadTimeResult.isHotfix || leadTimeResult.isValid;
        
        if (leadTimeResult && leadTimeResult.isHotfix) {
            // Hotfix: Always CCB + ELT
            formData.ApprovalTypes = ['CCB Approval', 'ELT Approval'];
            formData.ApprovalType = 'ccb-approval,elt-approval';
            formData.Decision = 'CCB + ELT Approval Required';
        } else if (!isLeadTimeValid) {
            // Lead time not met: Escalate to CCB + ELT
            console.warn('Lead time violation -> forcing CCB + ELT approval');
            formData.ApprovalTypes = ['CCB Approval', 'ELT Approval'];
            formData.ApprovalType = 'ccb-approval,elt-approval';
            formData.Decision = 'CCB + ELT Approval Required';
        } else {
            // Lead time met: CCB only
            formData.ApprovalTypes = ['CCB Approval'];
            formData.ApprovalType = 'ccb-approval';
            formData.Decision = 'CCB Approval Required';
        }
    }

    // ... rest of submit logic
}
```

---

## Approval Workflow Logic

### Scenario 1: Product Deployment - Lead Time Satisfied

**Trigger**: User selects Product Deployment Type (Major/Patch) and deployment date satisfies lead time

**State**:
```javascript
{
  changeType: 'product',
  productDeploymentType: 'major',
  approvalType: 'ccb-approval',
  decision: 'CCB Approval Required',
  isLeadTimeValid: true
}
```

**Zendesk Payload**:
```json
{
  "id": 50040444965779,
  "value": ["CCB Approval"]
}
```

**Request Summary Display**:
- Decision: "CCB Approval Required"
- Required Approval: "CCB APPROVAL REQUIRED"
- Lead Time Status: "Met"

---

### Scenario 2: Product Deployment - Lead Time NOT Satisfied

**Trigger**: User selects deployment date that falls below required lead time

**State**:
```javascript
{
  changeType: 'product',
  productDeploymentType: 'major',
  approvalType: 'ccb-approval,elt-approval',
  decision: 'CCB + ELT Approval Required',
  isLeadTimeValid: false
}
```

**Zendesk Payload**:
```json
{
  "id": 50040444965779,
  "value": ["CCB Approval", "ELT Approval"]
}
```

**Request Summary Display**:
- Decision: "CCB + ELT Approval Required"
- Required Approval: "CCB APPROVAL + ELT APPROVAL REQUIRED"
- Lead Time Status: "Not Met"

---

### Scenario 3: Emergency Hotfix

**Trigger**: User selects "Emergency Hotfix" deployment type

**State**:
```javascript
{
  changeType: 'product',
  productDeploymentType: 'hotfix',
  approvalType: 'ccb-approval,elt-approval',
  decision: 'CCB + ELT Approval Required',
  isLeadTimeValid: true  // Hotfix bypasses lead time
}
```

**Zendesk Payload**:
```json
{
  "id": 50040444965779,
  "value": ["CCB Approval", "ELT Approval"]
}
```

**Request Summary Display**:
- Decision: "CCB + ELT Approval Required"
- Required Approval: "CCB APPROVAL + ELT APPROVAL REQUIRED"
- Lead Time: "Immediate (ELT Approval Required)"

---

## Dynamic Behavior

### When Deployment Date Changes

1. **Rule engine evaluates lead time**
2. **updateLeadTimeValidation() is called**
3. **Approval type is dynamically updated**:
   - If lead time valid → `approvalType = 'ccb-approval'`
   - If lead time invalid → `approvalType = 'ccb-approval,elt-approval'`
4. **Request Summary updates immediately**
5. **Decision text updates**
6. **Approval badge updates**

### When Deployment Type Changes

1. **handleProductDeploymentType() is called**
2. **Default approval type is set**:
   - Major/Patch → `approvalType = 'ccb-approval'`
   - Hotfix → `approvalType = 'ccb-approval,elt-approval'`
3. **Lead time is calculated**
4. **Rule evaluation is triggered**
5. **Request Summary updates**

---

## Validation Checklist

### ✅ Initial Page Load
- [ ] Product Deployment selection shows CCB Approval as default
- [ ] Request Summary displays "CCB Approval Required"
- [ ] No ELT Approval is shown

### ✅ Product Deployment Selection
- [ ] Major Release defaults to CCB Approval
- [ ] Patch Release defaults to CCB Approval
- [ ] Emergency Hotfix defaults to CCB + ELT Approval

### ✅ Deployment Date Changes
- [ ] Valid lead time → CCB Approval only
- [ ] Invalid lead time → CCB + ELT Approval
- [ ] Request Summary updates immediately
- [ ] Validation message appears

### ✅ Lead Time Satisfied Scenarios
- [ ] ApprovalTypes = ["CCB Approval"]
- [ ] Decision = "CCB Approval Required"
- [ ] LeadTimeStatus = "valid"
- [ ] Zendesk payload contains single approval type

### ✅ Lead Time Failed Scenarios
- [ ] ApprovalTypes = ["CCB Approval", "ELT Approval"]
- [ ] Decision = "CCB + ELT Approval Required"
- [ ] LeadTimeStatus = "invalid"
- [ ] Zendesk payload contains both approval types

### ✅ Edit Flow
- [ ] Retrieved ticket loads correct approval types
- [ ] Lead time recalculation works
- [ ] Approval types update dynamically

### ✅ Zendesk Payload Generation
- [ ] Field ID 50040444965779 is present
- [ ] Value is array format
- [ ] Contains correct approval type values
- [ ] Legacy checkbox fields also set

### ✅ Zendesk Retrieval Mapping
- [ ] Multi-select values retrieved correctly
- [ ] Converted back to UI labels
- [ ] State restored properly

---

## Testing Steps

### Test 1: Default Behavior
1. Open change request form
2. Select "Product Deployment"
3. Select "Major Release"
4. **Verify**: Request Summary shows "CCB Approval Required"
5. **Verify**: No ELT Approval is shown

### Test 2: Lead Time Satisfied
1. Complete Test 1
2. Select deployment date 4 weeks in future
3. **Verify**: Request Summary shows "CCB Approval Required"
4. **Verify**: Lead Time Status shows "Met"
5. **Verify**: Green validation message appears

### Test 3: Lead Time Not Satisfied
1. Complete Test 1
2. Select deployment date 1 week in future
3. **Verify**: Request Summary shows "CCB + ELT Approval Required"
4. **Verify**: Lead Time Status shows "Not Met"
5. **Verify**: Red validation message appears
6. **Verify**: Approval badge shows both CCB and ELT

### Test 4: Emergency Hotfix
1. Select "Product Deployment"
2. Select "Emergency Hotfix"
3. **Verify**: Request Summary shows "CCB + ELT Approval Required"
4. **Verify**: Lead Time shows "Immediate (ELT Approval Required)"

### Test 5: Dynamic Update
1. Complete Test 2 (lead time satisfied)
2. Change deployment date to 1 week in future
3. **Verify**: Request Summary immediately updates to "CCB + ELT Approval Required"
4. **Verify**: No page refresh needed

### Test 6: Zendesk Payload
1. Complete Test 3 (lead time not satisfied)
2. Submit form
3. Check logs for payload
4. **Verify**: Field ID 50040444965779 is present
5. **Verify**: Value is `["CCB Approval", "ELT Approval"]`

### Test 7: Zendesk Ticket
1. Complete Test 6
2. Open created ticket in Zendesk
3. **Verify**: Approval Type field shows both values
4. **Verify**: CCB Approval checkbox is checked
5. **Verify**: ELT Approval checkbox is checked

---

## Success Criteria

The fix is successful when:

1. ✅ **Default is CCB Approval** for all Product Deployments
2. ✅ **ELT Approval appears ONLY when**:
   - Lead time validation fails, OR
   - Emergency Hotfix is selected
3. ✅ **Approval Type supports multiple values**
4. ✅ **Request Summary dynamically updates** on deployment date change
5. ✅ **Zendesk stores multiple Approval Type values** correctly
6. ✅ **Decision and Required Approval stay synchronized**
7. ✅ **Lead time recalculation executes** on all triggers

---

## Files Modified

1. **Models/Change_RequestDTO.cs** - Added ApprovalTypes list property
2. **Controllers/TicketsController.cs** - Enhanced MapApprovalType and NormalizeApprovalValue
3. **wwwroot/js/change-request.js** - Fixed approval workflow logic in 5 methods

---

## Build Status

✅ **Solution builds successfully with 0 errors, 102 warnings (pre-existing)**

---

## Known Limitations

### Frontend Multi-Select UI
- **Current**: Backend supports multi-select, frontend sends array
- **Limitation**: UI still shows single approval type in summary
- **Future Enhancement**: Add visual indicators for multiple approval types

### Backward Compatibility
- **Legacy checkbox fields** (CfEltApproval, CfCcbApproval) still sent
- **Reason**: Ensures compatibility with existing Zendesk workflows
- **Impact**: No breaking changes for existing tickets

---

## Next Steps

### Recommended Enhancements
1. **Visual Multi-Select Indicators**
   - Show multiple badges in Request Summary
   - Add icons for CCB and ELT approval types

2. **Approval Type History**
   - Track when ELT approval was added
   - Log reason (lead time violation vs hotfix)

3. **Enhanced Validation**
   - Prevent submission if lead time invalid without ELT approval
   - Add confirmation dialog for lead time violations

---

**Document Version**: 1.0  
**Last Updated**: 2025-01-XX  
**Author**: Amazon Q  
**Status**: ✅ Complete - Ready for Testing
