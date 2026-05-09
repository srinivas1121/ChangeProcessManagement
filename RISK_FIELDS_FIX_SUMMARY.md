# Risk Score, Risk Level, and Lead Time Status Fix

## Issues Fixed

### 1. Risk Score (Field ID: 45842912227731)
**Problem**: Risk score was calculated using only 4 factors with weighted multipliers, not reflecting all 11 risk assessment factors.

**Solution**:
- Updated `CalculateRiskScore()` method to sum ALL 11 risk factors (1-5 scale each)
- Frontend now calculates and sends `RiskScore` as numeric value
- Backend receives and sends to Zendesk field 45842912227731
- Maximum possible score: 55 (11 factors × 5 max value)

**Expected Payload**:
```json
{
  "id": 45842912227731,
  "value": 42
}
```

### 2. Risk Level (Field ID: 50023724183187)
**Problem**: Risk Level was sending UI labels ("Low", "Medium", "High") instead of Zendesk internal tags.

**Solution**:
- Added `MapRiskLevel()` method to convert UI values to Zendesk tags:
  - "Low" → "cr_risk_low"
  - "Medium" → "cr_risk_medium"
  - "High" → "cr_risk_high"
- Backend now sends proper Zendesk tags to field 50023724183187

**Expected Payload**:
```json
{
  "id": 50023724183187,
  "value": "cr_risk_high"
}
```

### 3. Lead Time Status (Field ID: 50024070393491)
**Problem**: Lead Time Status was not being mapped to Zendesk internal tags.

**Solution**:
- Added `MapLeadTimeStatus()` method to convert status to Zendesk tags:
  - "valid" / "met" → "cr_lead_met"
  - "invalid" / "not met" → "cr_lead_not_met"
- Frontend sends LeadTimeStatus based on `this.state.isLeadTimeValid`
- Backend maps and sends to field 50024070393491

**Expected Payload**:
```json
{
  "id": 50024070393491,
  "value": "cr_lead_met"
}
```

## ⚠️ CRITICAL ISSUE: Field ID Conflict

### Problem
**Team Readiness** (one of the 11 risk factors) and **Lead Time Status** are both configured to use the same Zendesk field ID: **50024070393491**

This creates a conflict because:
- Team Readiness expects values 1-5 (risk factor scale)
- Lead Time Status expects values "cr_lead_met" / "cr_lead_not_met"

### Current Implementation
To resolve the conflict, the backend currently:
1. **DOES NOT send Team Readiness** to avoid overwriting Lead Time Status
2. **DOES send Lead Time Status** to field 50024070393491

This means **Team Readiness risk factor is NOT recorded in Zendesk**.

### Recommended Action
**Verify the correct Zendesk field IDs**:
1. Check Zendesk admin panel for the actual field ID of "Lead Time Status"
2. If Lead Time Status has a different field ID, update `CfLeadTimeStatus` constant in `TicketsController.cs`
3. Once corrected, uncomment the Team Readiness line in `BuildCustomFields()`:
   ```csharp
   Add(CfTeamReadiness, dto.TeamReadiness);
   ```

## Validation Checklist

Before considering this issue resolved, verify:

- [ ] Risk Score appears in Zendesk with numeric value (0-55 range)
- [ ] Risk Level appears in Zendesk with correct tag (cr_risk_low/medium/high)
- [ ] Lead Time Status appears in Zendesk with correct tag (cr_lead_met/not_met)
- [ ] Retrieved tickets show correct values for all three fields
- [ ] Request Summary displays correct calculated values
- [ ] Check Zendesk logs for field IDs 45842912227731, 50023724183187, 50024070393491

## Debug Logging

The backend now logs the following for each ticket creation:
```
Ticket payload - RiskScore: {value}, RiskLevel: {value}, LeadTimeStatus: {value}
Zendesk ticket payload: {full JSON payload}
```

Check application logs to verify values are being sent correctly.

## Files Modified

1. **TicketsController.cs**:
   - Added `CfRiskLevel` constant
   - Updated `CalculateRiskScore()` to sum all 11 factors
   - Added `MapRiskLevel()` method
   - Added `MapLeadTimeStatus()` method
   - Updated `BuildCustomFields()` to send Risk Score, Risk Level, and Lead Time Status
   - Added debug logging for payload inspection
   - Commented out Team Readiness to avoid field ID conflict

2. **change-request.js**:
   - Updated `collectFormData()` to calculate and include `RiskScore` in payload
   - Risk score calculation matches backend logic (sum of all 11 factors)

3. **Change_RequestDTO.cs**:
   - Already has `RiskScore` property (double?)
   - Already has `LeadTimeStatus` property (string?)
   - Already has `RiskLevel` property (string)

## Testing Steps

1. Fill out a complete change request form with all 11 risk factors
2. Submit the form
3. Check browser console for payload (should show RiskScore as number)
4. Check backend logs for "Ticket payload" log entry
5. Check Zendesk ticket to verify:
   - Risk Score field (45842912227731) has numeric value
   - Risk Level field (50023724183187) has cr_risk_* tag
   - Lead Time Status field (50024070393491) has cr_lead_* tag
6. Retrieve the ticket via API and verify fields are populated

## Next Steps

1. **Immediate**: Test ticket creation and verify the three fields appear in Zendesk
2. **Follow-up**: Resolve the Team Readiness / Lead Time Status field ID conflict
3. **Validation**: Confirm all 11 risk factors are being recorded (currently only 10 due to conflict)
