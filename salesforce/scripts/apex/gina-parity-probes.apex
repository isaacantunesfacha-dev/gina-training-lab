// Read-only parity probe for GinaRules.evaluate. No DML, no SOQL.
// Run from salesforce/:  sf apex run -o gina-dev -f scripts/apex/gina-parity-probes.apex
// Compare the GINA_PARITY rows with docs/evaluation/WEAKNESS-REPORT.md.
Date today = Date.newInstance(2026, 10, 3);


Map<String, List<Object>> cases = new Map<String, List<Object>>{
    'ignored_new_customer' => new List<Object>{ new List<Integer>{ 10 }, false, 'granted', 5 },
    'ignored_oneoff' => new List<Object>{ new List<Integer>{ 45 }, false, 'granted', 7 },
    'ignored_exact_3' => new List<Object>{ new List<Integer>{ 30, 20, 10 }, false, 'granted', 3 },
    'consent_conflicted' => new List<Object>{ new List<Integer>{ 80, 50 }, false, 'conflicted', 0 },
    'consent_null' => new List<Object>{ new List<Integer>{ 80, 50 }, false, null, 0 },
    'ratio_3x_annual' => new List<Object>{ new List<Integer>{ 1826, 1461, 1096 }, false, 'granted', 0 },
    'ratio_1_5x_mid' => new List<Object>{ new List<Integer>{ 177, 127, 76 }, false, 'granted', 0 },
    'ratio_exact_3_1' => new List<Object>{ new List<Integer>{ 51, 41, 31 }, false, 'granted', 0 },
    'vip_dormant' => new List<Object>{ new List<Integer>{ 50, 40 }, true, 'granted', 0 },
    'vip_delayed' => new List<Object>{ new List<Integer>{ 36, 26, 16 }, true, 'granted', 0 }
};

for (String id : cases.keySet()) {
    List<Object> c = cases.get(id);
    List<Date> dates = new List<Date>();
    for (Integer ago : (List<Integer>) c[0]) dates.add(today.addDays(-ago));
    GinaRules.Decision d = GinaRules.evaluate(dates, today, 100, (Boolean) c[1], (String) c[2], (Integer) c[3]);
    System.debug(LoggingLevel.ERROR, 'GINA_PARITY|' + id + '|' + d.classification + '|' + d.recommendedAction + '|' + d.ratio);
}
