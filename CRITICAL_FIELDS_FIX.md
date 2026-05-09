# CRITICAL FIELDS FIX: Risk Score, Product, System Environment

## Issues Fixed

### 1. Risk Score (Field ID: 45842912227731) ✅

**Problem**: 
- Risk Score was calculated in backend but DTO.RiskScore from frontend was ignored
- Backend calculation was being used instead of frontend-calculated value

**Solution**:
- Backend now prioritizes `dto.RiskScore` from frontend if provided
- Falls back to backend calculation if frontend value is missing or zero
- Frontend calculates sum of all 11 risk factors (1-5 scale each)
- Maximum possible score: 55 (11 factors × 5)

**Code Changes**:
```csharp
// Backend: TicketsController.cs
var riskScore = dto.RiskScore.HasValue && dto.RiskScore.Value > 0 
    ? (int)dto.RiskScore.Value 
    : CalculateRiskScore(dto);
Add(CfRiskScore, riskScore);
```

```javascript
// Frontend: change-request.js
const riskScore = filledCount === riskFactors.length ? totalScore : 0;
formData.RiskScore = riskScore;
```

**Expected Payload**:
```json
{
  "id": 45842912227731,
  "value": 42
}
```

---

### 2. Product Mapping (Field ID: 51519015710867) ✅

**Problem**: 
- Product was being sent to WRONG field ID (45842909772563)
- UI labels were being sent instead of Zendesk internal tags
- No mapping function existed for Product field

**Solution**:
- Created `MapProduct()` method with complete UI → Zendesk tag mapping
- Updated field ID to correct value: 51519015710867
- All 11 products now map to correct Zendesk tags

**Product Mappings**:
| UI Label | Zendesk Tag |
|----------|-------------|
| Aerialink | cr_aerialink |
| EONS | cr_eons |
| EONS2 | cr_eons2 |
| EONS3 | cr_eons3 |
| High Throughput | cr_eons |
| HVCA | cr_hvca |
| ALERT | cr_alert |
| TextBlue | cr_textblue |
| Reach | cr_reach |
| Enforce | cr_enforce |
| Skywalker | cr_skywalker |
| i2SMS | cr_i2sms |

**Code Changes**:
```csharp
private const long CfProduct = 51519015710867;

private string MapProduct(string product) =>
    product?.Trim() switch
    {
        "Aerialink" => "cr_aerialink",
        "EONS" => "cr_eons",
        "EONS2" => "cr_eons2",
        "EONS3" => "cr_eons3",
        "High Throughput" => "cr_eons",
        "HVCA" => "cr_hvca",
        "ALERT" => "cr_alert",
        "TextBlue" => "cr_textblue",
        "Reach" => "cr_reach",
        "Enforce" => "cr_enforce",
        "Skywalker" => "cr_skywalker",
        "i2SMS" => "cr_i2sms",
        _ => null
    };

// In BuildCustomFields():
var productTag = MapProduct(dto.Product);
if (!string.IsNullOrWhiteSpace(productTag))
{
    Add(CfProduct, productTag);
}
```

**Expected Payload**:
```json
{
  "id": 51519015710867,
  "value": "cr_skywalker"
}
```

---

### 3. System Environment Mapping (Field ID: 45842885249811) ✅

**Problem**: 
- UI labels were being sent instead of Zendesk internal tags
- Old MapEnvironment() function had incorrect tag names
- Field was being populated with raw UI value

**Solution**:
- Renamed to `MapSystemEnvironment()` for clarity
- Updated all mappings to match Zendesk requirements
- Handles both value and label from dropdown

**Environment Mappings**:
| UI Value | UI Label | Zendesk Tag |
|----------|----------|-------------|
| production | Production | enviroment_prod |
| stage | Stage | enviroment_stage |
| qa | QA | enviroment_qa |
| uat | UAT | enviroment_dev |
| dev | Development | enviroment_dev |
| n/a | N/A | enviroment_n/a |

**Code Changes**:
```csharp
private const long CfSystemEnvironment = 45842885249811;

private string MapSystemEnvironment(string env) =>
    env?.Trim().ToLower() switch
    {
        "production" => "enviroment_prod",
        "stage" => "enviroment_stage",
        "qa" => "enviroment_qa",
        "uat" => "enviroment_dev",
        "dev" => "enviroment_dev",
        "development" => "enviroment_dev",
        "n/a" => "enviroment_n/a",
        _ => null
    };

// In BuildCustomFields():
var environmentTag = MapSystemEnvironment(dto.Environment);
if (!string.IsNullOrWhiteSpace(environmentTag))
{
    Add(CfSystemEnvironment, environmentTag);
}
```

**Expected Payload**:
```json
{
  "id": 45842885249811,
  "value": "enviroment_prod"
}
```

---

## Debug Logging Added

The backend now logs comprehensive information for debugging:

1. **DTO Values**:
```
Ticket payload - RiskScore: {value}, RiskLevel: {value}, Product: {value}, Environment: {value}, LeadTimeStatus: {value}
```

2. **Custom Fields Array**:
```
Custom fields array: {full JSON array}
```

3. **Field IDs Present**:
```
Field IDs in payload: 45842912227731, 51519015710867, 45842885249811, ...
```

4. **Critical Fields Verification**:
```
Critical fields present - RiskScore: True, Product: True, Environment: True
```

5. **Full Payload**:
```
Zendesk ticket payload: {complete ticket JSON}
```

---

## Validation Checklist

### Before Submission
- [ ] All 11 risk factors filled out (values 1-5)
- [ ] Product selected from dropdown
- [ ] Environment selected from dropdown
- [ ] Risk Score calculated in frontend (check browser console)

### After Submission
- [ ] Check application logs for "Critical fields present" message
- [ ] Verify all three show as "True"
- [ ] Check "Field IDs in payload" contains: 45842912227731, 51519015710867, 45842885249811
- [ ] Review full "Zendesk ticket payload" in logs

### In Zendesk
- [ ] Risk Score field (45842912227731) shows numeric value (0-55)
- [ ] Product field (51519015710867) shows product name
- [ ] System Environment field (45842885249811) shows environment name
- [ ] All three fields are populated (not empty)

### Retrieval Test
- [ ] Retrieve ticket via API
- [ ] Verify custom_fields array contains all three field IDs
- [ ] Verify values are Zendesk tags (not UI labels)

---

## Testing Steps

### 1. Create New Change Request

1. Fill out complete form:
   - Change Type: Product Deployment
   - Deployment Type: Patch
   - Business Unit: Agent511
   - Product: **Skywalker**
   - Environment: **Production**
   - Fill all 11 risk factors with values 1-5

2. Submit form

3. Check browser console for payload (should show RiskScore as number)

4. Check backend logs for:
   ```
   Critical fields present - RiskScore: True, Product: True, Environment: True
   ```

5. Open Zendesk ticket and verify:
   - Risk Score = numeric value
   - Product = Skywalker (or cr_skywalker in raw data)
   - System Environment = Production (or enviroment_prod in raw data)

### 2. Test All Products

Test each product to ensure mapping works:
- Aerialink → cr_aerialink
- EONS → cr_eons
- Skywalker → cr_skywalker
- i2SMS → cr_i2sms
- etc.

### 3. Test All Environments

Test each environment to ensure mapping works:
- Production → enviroment_prod
- Stage → enviroment_stage
- UAT → enviroment_dev
- Development → enviroment_dev

### 4. Test Risk Score Calculation

Test with different risk factor combinations:
- All 1s = Risk Score 11
- All 3s = Risk Score 33
- All 5s = Risk Score 55
- Mixed values = Sum of all 11 factors

---

## Files Modified

1. **TicketsController.cs**:
   - Added `CfProduct` constant (51519015710867)
   - Added `CfSystemEnvironment` constant (45842885249811)
   - Created `MapProduct()` method with 11 product mappings
   - Created `MapSystemEnvironment()` method with 6 environment mappings
   - Updated `BuildCustomFields()` to use mapped tags for Product and Environment
   - Updated Risk Score logic to prioritize frontend-calculated value
   - Added comprehensive debug logging

2. **change-request.js**:
   - Already calculates RiskScore correctly (sum of 11 factors)
   - Already sends RiskScore in formData

3. **Change_RequestDTO.cs**:
   - Already has RiskScore property (double?)
   - Already has Product property (string)
   - Already has Environment property (string)

---

## Common Issues & Solutions

### Issue: Risk Score shows 0 in Zendesk
**Solution**: Ensure all 11 risk factors are filled before submission. Check browser console for RiskScore value in payload.

### Issue: Product field empty in Zendesk
**Solution**: Verify product is selected from dropdown. Check logs for "Product: {value}" to confirm it's being sent.

### Issue: Environment field empty in Zendesk
**Solution**: Verify environment is selected from dropdown. Check logs for "Environment: {value}" to confirm it's being sent.

### Issue: Field IDs missing from payload
**Solution**: Check "Field IDs in payload" log entry. If missing, the mapping function returned null (invalid value).

---

## Next Steps

1. **Immediate**: Build and deploy the updated code
2. **Test**: Create a test ticket with all fields populated
3. **Verify**: Check Zendesk to confirm all three fields are visible
4. **Validate**: Retrieve ticket via API to verify tags are correct
5. **Monitor**: Check logs for any mapping errors

---

## Success Criteria

✅ Risk Score appears in Zendesk with numeric value (0-55)
✅ Product appears in Zendesk with correct product name
✅ System Environment appears in Zendesk with correct environment name
✅ Retrieved tickets show correct Zendesk tags in custom_fields
✅ Logs show "Critical fields present - RiskScore: True, Product: True, Environment: True"
✅ All three field IDs present in payload: 45842912227731, 51519015710867, 45842885249811
