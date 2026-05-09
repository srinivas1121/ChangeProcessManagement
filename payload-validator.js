// ============================================
// Approval Type Payload Validator
// ============================================
// Paste this into browser console BEFORE submitting a change request
// to validate the payload structure

(function() {
    console.log('%c=== Approval Type Payload Validator Installed ===', 'color: #10b981; font-weight: bold; font-size: 14px;');
    console.log('Submit a change request to validate the payload...\n');

    const originalFetch = window.fetch;
    
    window.fetch = function(...args) {
        if (args[0].includes('/api/tickets/create')) {
            console.log('%c\n=== PAYLOAD VALIDATION STARTED ===', 'color: #3b82f6; font-weight: bold; font-size: 16px;');
            
            try {
                const payload = JSON.parse(args[1].body);
                
                // Display full payload
                console.log('%c\n1. Full Payload:', 'color: #6366f1; font-weight: bold;');
                console.log(JSON.stringify(payload, null, 2));
                
                // Check ApprovalType field (singular)
                console.log('%c\n2. ApprovalType Field Check:', 'color: #6366f1; font-weight: bold;');
                if (payload.hasOwnProperty('ApprovalType')) {
                    console.log('✅ PASS: ApprovalType (singular) field present');
                    console.log('   Type:', Array.isArray(payload.ApprovalType) ? 'Array' : typeof payload.ApprovalType);
                    console.log('   Value:', JSON.stringify(payload.ApprovalType));
                    
                    if (Array.isArray(payload.ApprovalType)) {
                        console.log('✅ PASS: ApprovalType is an array');
                        console.log('   Length:', payload.ApprovalType.length);
                        console.log('   Values:', payload.ApprovalType.join(', '));
                    } else {
                        console.error('❌ FAIL: ApprovalType is NOT an array!');
                        console.error('   Expected: Array, Got:', typeof payload.ApprovalType);
                    }
                } else {
                    console.error('❌ FAIL: ApprovalType field missing!');
                }
                
                // Check for old ApprovalTypes field (plural - should not exist)
                console.log('%c\n3. Legacy Field Check:', 'color: #6366f1; font-weight: bold;');
                if (payload.hasOwnProperty('ApprovalTypes')) {
                    console.warn('⚠️ WARNING: ApprovalTypes (plural) field present');
                    console.warn('   This is legacy field - should use ApprovalType (singular)');
                    console.warn('   Value:', JSON.stringify(payload.ApprovalTypes));
                } else {
                    console.log('✅ PASS: No legacy ApprovalTypes (plural) field');
                }
                
                // Check for old Zendesk fields in custom_fields (if present)
                console.log('%c\n4. Old Zendesk Field Check:', 'color: #6366f1; font-weight: bold;');
                if (payload.custom_fields && Array.isArray(payload.custom_fields)) {
                    const hasOldEltField = payload.custom_fields.some(f => f.id === 51245621241107);
                    const hasOldCcbField = payload.custom_fields.some(f => f.id === 51245655927571);
                    const hasNewApprovalField = payload.custom_fields.find(f => f.id === 50040444965779);
                    
                    if (hasOldEltField) {
                        console.error('❌ FAIL: Old ELT field (51245621241107) found in custom_fields!');
                    } else {
                        console.log('✅ PASS: Old ELT field (51245621241107) NOT present');
                    }
                    
                    if (hasOldCcbField) {
                        console.error('❌ FAIL: Old CCB field (51245655927571) found in custom_fields!');
                    } else {
                        console.log('✅ PASS: Old CCB field (51245655927571) NOT present');
                    }
                    
                    if (hasNewApprovalField) {
                        console.log('✅ PASS: New Approval Type field (50040444965779) present');
                        console.log('   Value:', JSON.stringify(hasNewApprovalField.value));
                        
                        if (Array.isArray(hasNewApprovalField.value)) {
                            console.log('✅ PASS: Approval Type value is array');
                        } else {
                            console.error('❌ FAIL: Approval Type value is NOT array!');
                        }
                    } else {
                        console.warn('⚠️ INFO: New Approval Type field not yet in custom_fields (will be added by backend)');
                    }
                } else {
                    console.log('ℹ️ INFO: custom_fields not present in payload (normal for frontend payload)');
                }
                
                // Validation Summary
                console.log('%c\n=== VALIDATION SUMMARY ===', 'color: #3b82f6; font-weight: bold; font-size: 16px;');
                
                const checks = [];
                let allPassed = true;
                
                // Check 1: ApprovalType field exists
                if (payload.hasOwnProperty('ApprovalType')) {
                    checks.push({ name: 'ApprovalType field present', passed: true });
                } else {
                    checks.push({ name: 'ApprovalType field present', passed: false });
                    allPassed = false;
                }
                
                // Check 2: ApprovalType is array
                if (Array.isArray(payload.ApprovalType)) {
                    checks.push({ name: 'ApprovalType is array', passed: true });
                } else {
                    checks.push({ name: 'ApprovalType is array', passed: false });
                    allPassed = false;
                }
                
                // Check 3: No legacy ApprovalTypes field
                if (!payload.hasOwnProperty('ApprovalTypes')) {
                    checks.push({ name: 'No legacy ApprovalTypes field', passed: true });
                } else {
                    checks.push({ name: 'No legacy ApprovalTypes field', passed: false });
                    allPassed = false;
                }
                
                // Display checks
                checks.forEach(check => {
                    const icon = check.passed ? '✅' : '❌';
                    const color = check.passed ? 'color: #10b981' : 'color: #ef4444';
                    console.log(`%c${icon} ${check.name}`, color);
                });
                
                // Final verdict
                console.log('\n');
                if (allPassed) {
                    console.log('%c✅ ALL CHECKS PASSED - Payload is correct!', 'color: #10b981; font-weight: bold; font-size: 14px; background: #d1fae5; padding: 8px;');
                    console.log('%cRequest will be submitted...', 'color: #059669;');
                } else {
                    console.error('%c❌ VALIDATION FAILED - Payload has issues!', 'color: #ef4444; font-weight: bold; font-size: 14px; background: #fee2e2; padding: 8px;');
                    console.error('%c⚠️ Review the errors above before proceeding', 'color: #dc2626;');
                    
                    // Optional: Uncomment to block submission on validation failure
                    // alert('STOP: Payload validation failed. Check browser console for details.');
                    // throw new Error('Payload validation failed');
                }
                
                console.log('%c\n=== VALIDATION COMPLETE ===\n', 'color: #3b82f6; font-weight: bold; font-size: 16px;');
                
            } catch (error) {
                console.error('%c❌ ERROR: Failed to parse payload', 'color: #ef4444; font-weight: bold;');
                console.error(error);
            }
        }
        
        return originalFetch.apply(this, args);
    };
    
    console.log('%c✅ Validator ready. Submit a change request to validate.\n', 'color: #10b981; font-weight: bold;');
})();
