(() => {
  // src/popup/i18n.js
  var AutoAzubiI18n = {
    en: {
      titleText: "AutoAzubi Extractor",
      subtitleText: "Azubi & Business Lead Extractor",
      statusIdle: "Ready",
      statusFinished: "Completed",
      statusRunning: "Extracting",
      statusPaused: "Paused",
      targetLabel: "Limit",
      offersLabel: "Offers:",
      counterLabel: "EXTRACTED",
      startBtn: "Start Extraction",
      pauseBtn: "Pause",
      resumeBtn: "Resume",
      stopBtn: "Stop",
      settingsTitle: "Settings",
      langLabel: "Language",
      themeLabel: "Theme",
      themeSystem: "System Auto",
      themeLight: "Light Mode",
      themeDark: "Dark Mode",
      tabJobs: "Job Portals",
      tabGmaps: "Google Maps",
      captchaLabel: "Captcha Sound",
      finishLabel: "Finish Sound",
      autoExportLabel: "Auto-Export on Finish",
      deepEmailLookupLabel: "Deep Email Lookup",
      deepEmailPermissionGranted: "Website permissions granted",
      deepEmailPermissionDenied: "Permissions required for deep lookup",
      exportExcelBtn: "Excel",
      throttling: "Rate limiting...",
      refreshPage: "Please refresh the page",
      openPortalFirst: "Please open a supported portal first (e.g. Arbeitsagentur, Ausbildung.de, or Google Maps).",
      waitingCaptcha: "Waiting for Captcha",
      gmapsTitle: "Local Business Extractor",
      gmapsSearchBtn: "Search on Google Maps",
      modalTitle: "Clear Data",
      modalDesc: "Are you sure you want to clear all scraped data? This action cannot be undone.",
      modalCancel: "Cancel",
      modalConfirm: "Clear All",
      gmapsKwPlaceholder: "Select or type industry...",
      gmapsCityPlaceholder: "Select or type city...",
      tabHistory: "History",
      previewTitle: "Data Preview",
      previewCompany: "Company",
      previewEmail: "Email",
      previewEmpty: "No data extracted yet",
      historyEmpty: "No scraping sessions yet",
      historyEmptyDesc: "Start extracting from a portal and your sessions will appear here",
      clearHistoryBtn: "Clear",
      toastFinished: "Extraction complete",
      toastError: "Extraction failed",
      toastCaptcha: "Captcha detected — solve to continue",
      toastExported: "Data exported successfully",
      toastAutoExported: "Leads automatically exported to Excel",
      toastReset: "All data cleared",
      copyEmailsBtn: "Copy Emails",
      toastEmailsCopied: "Copied {count} emails to clipboard",
      toastNoEmails: "No emails found to copy",
      lifetimeStatsTitle: "Lifetime Overview",
      lifetimeTotalLeads: "Total Leads",
      lifetimeDiscoveryRate: "Email Discovery",
      lifetimeSessions: "Sessions",
      portalDistributionTitle: "Portal Distribution",
      historyTimelineTitle: "Recent Sessions",
      gmapsFillBoth: "Please enter an industry and city",
      gmapsFillIndustry: "Please enter or select an industry",
      gmapsFillCity: "Please enter or select a city",
      clearHistoryTitle: "Clear History",
      clearHistoryDesc: "Are you sure you want to clear your scraping history? This action cannot be undone.",
      activityReady: "Ready to start...",
      activityExtracting: "Extracting data...",
      activityDownload: "Ready to download.",
      activityStopped: "Stopped early: no more emails found.",
      activityCaptcha: "Captcha detected... Please solve.",
      metricsElapsed: "Elapsed",
      metricsSpeed: "Speed",
      metricsEta: "ETA",
      metricsDone: "Done",
      metricsPerMin: "/min",
      limitMax: "MAX",
      openPortalLabel: "Open Portal",
      gmapsSubtitle: "Search & extract business contacts",
      gmapsIndustryLabel: "INDUSTRY",
      gmapsCityLabel: "CITY",
      gmapsTip: "<strong>Search</strong> opens one tab (switch to <strong>Job Portals → Start</strong>), or use <strong>+ Queue → Run Queue</strong> to automate multiple cities.",
      unknownPortal: "Unknown",
      leadsUnit: "leads",
      sessionUnit: "session",
      sessionsUnit: "sessions",
      portalUnit: "portal",
      portalsUnit: "portals",
      noDistributionData: "No distribution data yet",
      resumeBannerTitle: "Session interrupted",
      resumeBannerDesc: "{count} leads saved. Navigate to the portal and click Start to resume.",
      conflictBannerTitle: "Extraction in Progress",
      conflictBannerDesc: "Extraction is active on {portal}. Switch to that tab or stop it to begin here.",
      conflictSwitchBtn: "Switch to Tab",
      conflictStopBtn: "Stop Session",
      noSuggestions: "No matching suggestions",
      onboardingStep1Title: "Step 1 — Open a Portal",
      onboardingStep1Desc: "Click any portal button to navigate to a job search site. Search for Ausbildung listings first.",
      onboardingStep2Title: "Step 2 — Set Your Limit",
      onboardingStep2Desc: "Choose how many leads to extract. Click MAX to extract all available offers.",
      onboardingStep3Title: "Step 3 — Start Extraction",
      onboardingStep3Desc: "Hit Start and the extension will automatically extract company details, emails, and contact info.",
      onboardingSkip: "Skip",
      onboardingNext: "Next →",
      onboardingGotIt: "Got it!",
      previewFooterHint: "Showing recent {count} of {total} leads • Full dataset in Excel",
      selectorDriftStatus: "Check Selectors",
      activitySelectorDrift: "No matching listings found — site layout may have changed.",
      toastSelectorDrift: "Portal layout may have changed (0 listings matched)",
      gmapsQueueAddBtn: "+ Queue",
      gmapsQueueRunBtn: "Run Queue",
      gmapsQueueClearBtn: "Clear",
      gmapsQueueStatusRunning: "Queue {current}/{total}: {label}",
      gmapsQueueAdded: "Added {count} search(es) to queue",
      gmapsQueueStarted: "Batch queue started ({count} searches)",
      gmapsQueueEmpty: "Add at least one industry & city pair first",
      previewSearchPlaceholder: "Filter company, job, email...",
      previewAllFilter: "All",
      previewClearPortalBtn: "Clear View",
      previewFilteredHint: "Showing {shown} matching leads ({total} total)",
      previewNoMatches: "No leads match the active filter",
      toastLeadDeleted: "Lead removed",
      toastFilteredCleared: "Cleared {count} lead(s)",
      historyDownloadExcel: "Excel",
      dismissBtn: "Dismiss",
      resetDataTitle: "Reset all data",
      limitMaxTitle: "Set to max available offers",
      copyEmailsTitle: "Copy all unique emails",
      replayTourLabel: "Quick Tour",
      replayTourBtn: "Replay",
      onboardingStep4Title: "Step 4 — Maps & Multi-City Queue",
      onboardingStep4Desc: "Switch to Google Maps anytime to queue industries across multiple cities and extract business leads automatically.",
      gmapsPerCityLimitLabel: "Per-city limit",
      gmapsQueueStopped: "Batch stopped — queued cities kept",
      gmapsQueueAllDuplicates: "Already in queue",
      gmapsMultiCitySearchHint: "Opening first match — use + Queue to run all combinations",
      detailRole: "Role",
      detailAddress: "Address",
      detailContact: "Contact",
      detailPhone: "Phone",
      detailPortal: "Portal",
      detailWebsite: "Website",
      previewRemoveLead: "Remove lead",
      clearFilteredTitle: "Clear Matching Leads",
      clearFilteredDesc: "Are you sure you want to delete all {count} matching lead(s) from this view?",
      gmapsDeepLookupLabel: "Deep Email Lookup (Websites)"
    },
    de: {
      titleText: "AutoAzubi Extractor",
      subtitleText: "Azubi- & B2B-Lead-Extraktor",
      statusIdle: "Bereit",
      statusFinished: "Abgeschlossen",
      statusRunning: "Extrahiere",
      statusPaused: "Pausiert",
      targetLabel: "Limit",
      offersLabel: "Angebote:",
      counterLabel: "EXTRAHIERT",
      startBtn: "Extraktion starten",
      pauseBtn: "Pause",
      resumeBtn: "Fortsetzen",
      stopBtn: "Stopp",
      settingsTitle: "Einstellungen",
      langLabel: "Sprache",
      themeLabel: "Design",
      themeSystem: "System (Automatisch)",
      themeLight: "Hell",
      themeDark: "Dunkel",
      tabJobs: "Job-Portale",
      tabGmaps: "Google Maps",
      captchaLabel: "Captcha-Ton",
      finishLabel: "Abschluss-Ton",
      autoExportLabel: "Autom. Export bei Abschluss",
      deepEmailLookupLabel: "Tiefensuche nach E-Mails",
      deepEmailPermissionGranted: "Website-Berechtigungen erteilt",
      deepEmailPermissionDenied: "Berechtigungen für Tiefensuche erforderlich",
      exportExcelBtn: "Excel",
      throttling: "Geschwindigkeitsbegrenzung...",
      refreshPage: "Bitte Seite neu laden",
      openPortalFirst: "Bitte öffnen Sie zuerst ein unterstütztes Portal (z.B. Arbeitsagentur, Ausbildung.de oder Google Maps).",
      waitingCaptcha: "Warte auf Captcha",
      gmapsTitle: "Lokaler Business-Extraktor",
      gmapsSearchBtn: "Auf Google Maps suchen",
      modalTitle: "Daten löschen",
      modalDesc: "Sind Sie sicher, dass Sie alle extrahierten Daten löschen möchten? Diese Aktion kann nicht rückgängig gemacht werden.",
      modalCancel: "Abbrechen",
      modalConfirm: "Alle löschen",
      gmapsKwPlaceholder: "Branche wählen oder eingeben...",
      gmapsCityPlaceholder: "Stadt wählen oder eingeben...",
      tabHistory: "Verlauf",
      previewTitle: "Datenvorschau",
      previewCompany: "Unternehmen",
      previewEmail: "E-Mail",
      previewEmpty: "Noch keine Daten extrahiert",
      historyEmpty: "Noch keine Extraktionssitzungen",
      historyEmptyDesc: "Starten Sie eine Extraktion und Ihre Sitzungen erscheinen hier",
      clearHistoryBtn: "Leeren",
      toastFinished: "Extraktion abgeschlossen",
      toastError: "Extraktion fehlgeschlagen",
      toastCaptcha: "Captcha erkannt – bitte lösen",
      toastExported: "Daten erfolgreich exportiert",
      toastAutoExported: "Leads automatisch als Excel exportiert",
      toastReset: "Alle Daten gelöscht",
      copyEmailsBtn: "E-Mails kopieren",
      toastEmailsCopied: "{count} E-Mails in die Zwischenablage kopiert",
      toastNoEmails: "Keine E-Mails zum Kopieren gefunden",
      lifetimeStatsTitle: "Gesamtübersicht",
      lifetimeTotalLeads: "Gesamte Leads",
      lifetimeDiscoveryRate: "E-Mail-Quote",
      lifetimeSessions: "Sitzungen",
      portalDistributionTitle: "Portal-Verteilung",
      historyTimelineTitle: "Letzte Sitzungen",
      gmapsFillBoth: "Bitte Branche und Stadt eingeben",
      gmapsFillIndustry: "Bitte Branche eingeben oder auswählen",
      gmapsFillCity: "Bitte Stadt eingeben oder auswählen",
      clearHistoryTitle: "Verlauf löschen",
      clearHistoryDesc: "Möchten Sie Ihren Scraping-Verlauf wirklich löschen? Dies kann nicht rückgängig gemacht werden.",
      activityReady: "Bereit zum Starten...",
      activityExtracting: "Daten werden extrahiert...",
      activityDownload: "Bereit zum Herunterladen.",
      activityStopped: "Vorzeitig beendet: keine weiteren E-Mails gefunden.",
      activityCaptcha: "Captcha erkannt... Bitte lösen.",
      metricsElapsed: "Vergangen",
      metricsSpeed: "Tempo",
      metricsEta: "ETA",
      metricsDone: "Fertig",
      metricsPerMin: "/min",
      limitMax: "MAX",
      openPortalLabel: "Portal öffnen",
      gmapsSubtitle: "Geschäftskontakte suchen & extrahieren",
      gmapsIndustryLabel: "BRANCHE",
      gmapsCityLabel: "STADT",
      gmapsTip: "<strong>Suchen</strong> öffnet einen Tab (zu <strong>Job-Portale → Start</strong> wechseln) oder über <strong>+ Warteschlange → Starten</strong> mehrere Städte automatisieren.",
      unknownPortal: "Unbekannt",
      leadsUnit: "Leads",
      sessionUnit: "Sitzung",
      sessionsUnit: "Sitzungen",
      portalUnit: "Portal",
      portalsUnit: "Portale",
      noDistributionData: "Noch keine Verteilungsdaten",
      resumeBannerTitle: "Sitzung unterbrochen",
      resumeBannerDesc: "{count} Leads gespeichert. Navigieren Sie zum Portal und klicken Sie auf Start, um fortzufahren.",
      conflictBannerTitle: "Extraktion läuft bereits",
      conflictBannerDesc: "Die Extraktion ist auf {portal} aktiv. Wechsle zum Tab oder stoppe sie, um hier zu starten.",
      conflictSwitchBtn: "Zum Tab wechseln",
      conflictStopBtn: "Sitzung stoppen",
      noSuggestions: "Keine passenden Vorschläge",
      onboardingStep1Title: "Schritt 1 — Portal öffnen",
      onboardingStep1Desc: "Klicken Sie auf eine Portal-Schaltfläche, um zu einer Jobbörse zu navigieren. Suchen Sie zuerst nach Ausbildungsangeboten.",
      onboardingStep2Title: "Schritt 2 — Limit festlegen",
      onboardingStep2Desc: "Wählen Sie, wie viele Leads extrahiert werden sollen. Klicken Sie auf MAX, um alle verfügbaren Angebote zu extrahieren.",
      onboardingStep3Title: "Schritt 3 — Extraktion starten",
      onboardingStep3Desc: "Klicken Sie auf Start und die Erweiterung extrahiert automatisch Firmendaten, E-Mails und Kontaktinformationen.",
      onboardingSkip: "Überspringen",
      onboardingNext: "Weiter →",
      onboardingGotIt: "Verstanden!",
      previewFooterHint: "Zeige {count} von {total} Leads • Vollständiger Export in Excel",
      selectorDriftStatus: "Selektoren prüfen",
      activitySelectorDrift: "Keine passenden Einträge gefunden — Seitenlayout hat sich evtl. geändert.",
      toastSelectorDrift: "Portal-Layout hat sich evtl. geändert (0 Treffer)",
      gmapsQueueAddBtn: "+ Warteschlange",
      gmapsQueueRunBtn: "Warteschlange starten",
      gmapsQueueClearBtn: "Leeren",
      gmapsQueueStatusRunning: "Warteschlange {current}/{total}: {label}",
      gmapsQueueAdded: "{count} Suche(n) zur Warteschlange hinzugefügt",
      gmapsQueueStarted: "Stapelverarbeitung gestartet ({count} Suchen)",
      gmapsQueueEmpty: "Bitte zuerst mindestens eine Branche & Stadt hinzufügen",
      previewSearchPlaceholder: "Firma, Stelle, E-Mail filtern...",
      previewAllFilter: "Alle",
      previewClearPortalBtn: "Ansicht leeren",
      previewFilteredHint: "Zeige {shown} passende Leads ({total} gesamt)",
      previewNoMatches: "Keine Leads entsprechen dem Filter",
      toastLeadDeleted: "Lead entfernt",
      toastFilteredCleared: "{count} Lead(s) entfernt",
      historyDownloadExcel: "Excel",
      dismissBtn: "Schließen",
      resetDataTitle: "Alle Daten zurücksetzen",
      limitMaxTitle: "Auf maximal verfügbare Angebote setzen",
      copyEmailsTitle: "Alle eindeutigen E-Mails kopieren",
      replayTourLabel: "Kurzanleitung",
      replayTourBtn: "Neu starten",
      onboardingStep4Title: "Schritt 4 — Maps & Städte-Warteschlange",
      onboardingStep4Desc: "Wechseln Sie jederzeit zu Google Maps, um Branchen für mehrere Städte automatisch in Reihe zu extrahieren.",
      gmapsPerCityLimitLabel: "Limit pro Stadt",
      gmapsQueueStopped: "Stapel gestoppt — Warteschlange bleibt erhalten",
      gmapsQueueAllDuplicates: "Bereits in der Warteschlange",
      gmapsMultiCitySearchHint: "Erster Treffer wird geöffnet — nutzen Sie + Warteschlange für alle Städte",
      detailRole: "Stelle",
      detailAddress: "Adresse",
      detailContact: "Kontakt",
      detailPhone: "Telefon",
      detailPortal: "Portal",
      detailWebsite: "Webseite",
      previewRemoveLead: "Lead entfernen",
      clearFilteredTitle: "Gefilterte Leads löschen",
      clearFilteredDesc: "Möchten Sie wirklich alle {count} passenden Lead(s) aus dieser Ansicht löschen?",
      gmapsDeepLookupLabel: "Tiefensuche (Firmen-Websites)"
    },
    fr: {
      titleText: "AutoAzubi Extractor",
      subtitleText: "Extracteur de Leads Azubi & Pro",
      statusIdle: "Prêt",
      statusFinished: "Terminé",
      statusRunning: "Extraction en cours",
      statusPaused: "En pause",
      targetLabel: "Limite",
      offersLabel: "Offres :",
      counterLabel: "EXTRAITS",
      startBtn: "Démarrer l'extraction",
      pauseBtn: "Pause",
      resumeBtn: "Reprendre",
      stopBtn: "Arrêter",
      settingsTitle: "Paramètres",
      langLabel: "Langue",
      themeLabel: "Thème",
      themeSystem: "Système (Automatique)",
      themeLight: "Mode clair",
      themeDark: "Mode sombre",
      tabJobs: "Portails d'emploi",
      tabGmaps: "Google Maps",
      captchaLabel: "Son de Captcha",
      finishLabel: "Son de fin",
      autoExportLabel: "Export auto à la fin",
      deepEmailLookupLabel: "Recherche approfondie d'e-mails",
      deepEmailPermissionGranted: "Autorisations de site accordées",
      deepEmailPermissionDenied: "Autorisations requises pour la recherche approfondie",
      exportExcelBtn: "Excel",
      throttling: "Régulation du débit...",
      refreshPage: "Veuillez actualiser la page",
      openPortalFirst: "Veuillez d'abord ouvrir un portail pris en charge (ex. Arbeitsagentur, Ausbildung.de ou Google Maps).",
      waitingCaptcha: "En attente du Captcha",
      gmapsTitle: "Extracteur d'entreprises locales",
      gmapsSearchBtn: "Rechercher sur Google Maps",
      modalTitle: "Effacer les données",
      modalDesc: "Êtes-vous sûr de vouloir effacer toutes les données extraites ? Cette action est irréversible.",
      modalCancel: "Annuler",
      modalConfirm: "Tout effacer",
      gmapsKwPlaceholder: "Sélectionnez ou tapez le secteur...",
      gmapsCityPlaceholder: "Sélectionnez ou tapez la ville...",
      tabHistory: "Historique",
      previewTitle: "Aperçu des données",
      previewCompany: "Entreprise",
      previewEmail: "E-mail",
      previewEmpty: "Aucune donnée extraite pour le moment",
      historyEmpty: "Aucune session d'extraction",
      historyEmptyDesc: "Commencez à extraire depuis un portail et vos sessions apparaîtront ici",
      clearHistoryBtn: "Effacer",
      toastFinished: "Extraction terminée",
      toastError: "Échec de l'extraction",
      toastCaptcha: "Captcha détecté — veuillez le résoudre",
      toastExported: "Données exportées avec succès",
      toastAutoExported: "Prospects exportés automatiquement vers Excel",
      toastReset: "Toutes les données ont été effacées",
      copyEmailsBtn: "Copier les e-mails",
      toastEmailsCopied: "{count} e-mails copiés dans le presse-papiers",
      toastNoEmails: "Aucun e-mail trouvé à copier",
      lifetimeStatsTitle: "Aperçu global",
      lifetimeTotalLeads: "Total des prospects",
      lifetimeDiscoveryRate: "Taux de découverte",
      lifetimeSessions: "Sessions",
      portalDistributionTitle: "Distribution par portail",
      historyTimelineTitle: "Sessions récentes",
      gmapsFillBoth: "Veuillez saisir un secteur et une ville",
      gmapsFillIndustry: "Veuillez saisir ou choisir un secteur",
      gmapsFillCity: "Veuillez saisir ou choisir une ville",
      clearHistoryTitle: "Effacer l'historique",
      clearHistoryDesc: "Voulez-vous vraiment effacer l'historique d'extraction ? Cette action est irréversible.",
      activityReady: "Prêt à démarrer...",
      activityExtracting: "Extraction des données...",
      activityDownload: "Prêt à télécharger.",
      activityStopped: "Arrêt anticipé : aucun e-mail supplémentaire trouvé.",
      activityCaptcha: "Captcha détecté... Veuillez le résoudre.",
      metricsElapsed: "Écoulé",
      metricsSpeed: "Vitesse",
      metricsEta: "ETA",
      metricsDone: "Terminé",
      metricsPerMin: "/min",
      limitMax: "MAX",
      openPortalLabel: "Ouvrir un portail",
      gmapsSubtitle: "Rechercher et extraire des contacts professionnels",
      gmapsIndustryLabel: "SECTEUR",
      gmapsCityLabel: "VILLE",
      gmapsTip: "<strong>Rechercher</strong> ouvre un onglet (puis <strong>Portails → Démarrer</strong>), ou utilisez <strong>+ File → Lancer</strong> pour automatiser plusieurs villes.",
      unknownPortal: "Inconnu",
      leadsUnit: "prospects",
      sessionUnit: "session",
      sessionsUnit: "sessions",
      portalUnit: "portail",
      portalsUnit: "portails",
      noDistributionData: "Aucune donnée de distribution",
      resumeBannerTitle: "Session interrompue",
      resumeBannerDesc: "{count} prospects enregistrés. Accédez au portail et cliquez sur Démarrer pour reprendre.",
      conflictBannerTitle: "Extraction en cours",
      conflictBannerDesc: "L'extraction est active sur {portal}. Basculez vers cet onglet ou arrêtez-la pour commencer ici.",
      conflictSwitchBtn: "Basculer vers l'onglet",
      conflictStopBtn: "Arrêter la session",
      noSuggestions: "Aucune suggestion correspondante",
      onboardingStep1Title: "Étape 1 — Ouvrir un portail",
      onboardingStep1Desc: "Cliquez sur un bouton de portail pour accéder à un site d'emploi. Recherchez d'abord des offres d'Ausbildung.",
      onboardingStep2Title: "Étape 2 — Définir la limite",
      onboardingStep2Desc: "Choisissez combien de prospects extraire. Cliquez sur MAX pour extraire toutes les offres disponibles.",
      onboardingStep3Title: "Étape 3 — Lancer l'extraction",
      onboardingStep3Desc: "Cliquez sur Démarrer et l'extension extraira automatiquement les coordonnées, e-mails et informations de contact.",
      onboardingSkip: "Passer",
      onboardingNext: "Suivant →",
      onboardingGotIt: "Compris !",
      previewFooterHint: "Affichage de {count} sur {total} leads • Export complet dans Excel",
      selectorDriftStatus: "Vérifier sélecteurs",
      activitySelectorDrift: "Aucune annonce correspondante — la mise en page du site a peut-être changé.",
      toastSelectorDrift: "La mise en page du portail a peut-être changé (0 résultat)",
      gmapsQueueAddBtn: "+ File d'attente",
      gmapsQueueRunBtn: "Lancer la file",
      gmapsQueueClearBtn: "Vider",
      gmapsQueueStatusRunning: "File {current}/{total} : {label}",
      gmapsQueueAdded: "{count} recherche(s) ajoutée(s) à la file",
      gmapsQueueStarted: "File lancée ({count} recherches)",
      gmapsQueueEmpty: "Ajoutez d'abord au moins un secteur et une ville",
      previewSearchPlaceholder: "Filtrer entreprise, poste, e-mail...",
      previewAllFilter: "Tout",
      previewClearPortalBtn: "Vider la vue",
      previewFilteredHint: "{shown} prospects correspondants ({total} au total)",
      previewNoMatches: "Aucun prospect ne correspond au filtre",
      toastLeadDeleted: "Prospect supprimé",
      toastFilteredCleared: "{count} prospect(s) supprimé(s)",
      historyDownloadExcel: "Excel",
      dismissBtn: "Fermer",
      resetDataTitle: "Réinitialiser toutes les données",
      limitMaxTitle: "Définir sur le maximum d'offres disponibles",
      copyEmailsTitle: "Copier tous les e-mails uniques",
      replayTourLabel: "Visite guidée",
      replayTourBtn: "Revoir",
      onboardingStep4Title: "Étape 4 — Maps & File multi-villes",
      onboardingStep4Desc: "Passez à Google Maps pour enchaîner automatiquement l'extraction d'entreprises sur plusieurs villes.",
      gmapsPerCityLimitLabel: "Limite par ville",
      gmapsQueueStopped: "Lot arrêté — la file reste conservée",
      gmapsQueueAllDuplicates: "Déjà dans la file d'attente",
      gmapsMultiCitySearchHint: "Ouverture du premier résultat — utilisez + File pour tout lancer",
      detailRole: "Poste",
      detailAddress: "Adresse",
      detailContact: "Contact",
      detailPhone: "Téléphone",
      detailPortal: "Portail",
      detailWebsite: "Site web",
      previewRemoveLead: "Supprimer ce prospect",
      clearFilteredTitle: "Supprimer les prospects filtrés",
      clearFilteredDesc: "Voulez-vous vraiment supprimer les {count} prospect(s) affiché(s) de cette vue ?",
      gmapsDeepLookupLabel: "Recherche approfondie (Sites web)"
    },
    ar: {
      titleText: "AutoAzubi Extractor",
      subtitleText: "مستخرج بيانات التدريب المهني والأعمال",
      statusIdle: "جاهز",
      statusFinished: "مكتمل",
      statusRunning: "استخراج",
      statusPaused: "متوقف مؤقتاً",
      targetLabel: "الحد",
      offersLabel: "العروض:",
      counterLabel: "مستخرج",
      startBtn: "بدء الاستخراج",
      pauseBtn: "إيقاف مؤقت",
      resumeBtn: "استئناف",
      stopBtn: "إيقاف",
      settingsTitle: "الإعدادات",
      langLabel: "اللغة",
      themeLabel: "المظهر",
      themeSystem: "تلقائي (النظام)",
      themeLight: "فاتح",
      themeDark: "داكن",
      tabJobs: "بوابات الوظائف",
      tabGmaps: "خرائط جوجل",
      captchaLabel: "صوت الكابتشا",
      finishLabel: "صوت الانتهاء",
      autoExportLabel: "تصدير تلقائي عند الانتهاء",
      deepEmailLookupLabel: "البحث العميق عن البريد",
      deepEmailPermissionGranted: "تم منح أذونات المواقع",
      deepEmailPermissionDenied: "الأذونات مطلوبة للبحث العميق",
      exportExcelBtn: "Excel",
      throttling: "تحديد السرعة...",
      refreshPage: "يرجى تحديث الصفحة",
      openPortalFirst: "يرجى فتح بوابة تدريب مدعومة أولاً (مثل Arbeitsagentur أو Ausbildung.de أو خرائط Google).",
      waitingCaptcha: "في انتظار الكابتشا",
      gmapsTitle: "مستخرج الشركات المحلية",
      gmapsSearchBtn: "البحث في خرائط جوجل",
      modalTitle: "مسح البيانات",
      modalDesc: "هل أنت متأكد أنك تريد مسح جميع البيانات المستخرجة؟ لا يمكن التراجع عن هذا الإجراء.",
      modalCancel: "إلغاء",
      modalConfirm: "مسح الكل",
      gmapsKwPlaceholder: "اختر أو اكتب المجال...",
      gmapsCityPlaceholder: "اختر أو اكتب المدينة...",
      tabHistory: "السجل",
      previewTitle: "معاينة البيانات",
      previewCompany: "الشركة",
      previewEmail: "البريد",
      previewEmpty: "لم يتم استخراج بيانات بعد",
      historyEmpty: "لا توجد جلسات استخراج بعد",
      historyEmptyDesc: "ابدأ الاستخراج من بوابة وستظهر جلساتك هنا",
      clearHistoryBtn: "مسح",
      toastFinished: "اكتمل الاستخراج",
      toastError: "فشل الاستخراج",
      toastCaptcha: "تم اكتشاف كابتشا - قم بحلها للمتابعة",
      toastExported: "تم تصدير البيانات بنجاح",
      toastAutoExported: "تم تصدير جهات الاتصال تلقائيًا إلى Excel",
      toastReset: "تم مسح جميع البيانات",
      copyEmailsBtn: "نسخ الإيميلات",
      toastEmailsCopied: "تم نسخ {count} بريد إلكتروني للحافظة",
      toastNoEmails: "لم يتم العثور على عناوين بريد للنسخ",
      lifetimeStatsTitle: "نظرة عامة شاملة",
      lifetimeTotalLeads: "إجمالي العملاء",
      lifetimeDiscoveryRate: "نسبة العثور على البريد",
      lifetimeSessions: "الجلسات",
      portalDistributionTitle: "توزيع البوابات",
      historyTimelineTitle: "الجلسات الأخيرة",
      gmapsFillBoth: "يرجى إدخال المجال والمدينة",
      gmapsFillIndustry: "يرجى إدخال أو اختيار المجال",
      gmapsFillCity: "يرجى إدخال أو اختيار المدينة",
      clearHistoryTitle: "مسح السجل",
      clearHistoryDesc: "هل أنت متأكد أنك تريد مسح سجل الاستخراج بالكامل؟ لا يمكن التراجع عن هذا الإجراء.",
      activityReady: "جاهز للبدء...",
      activityExtracting: "جارِ استخراج البيانات...",
      activityDownload: "جاهز للتحميل.",
      activityStopped: "توقف مبكرًا: لم يتم العثور على مزيد من الإيميلات.",
      activityCaptcha: "تم اكتشاف كابتشا... يرجى حلها.",
      metricsElapsed: "المنقضي",
      metricsSpeed: "السرعة",
      metricsEta: "الوقت المتبقي",
      metricsDone: "تم",
      metricsPerMin: "/دقيقة",
      limitMax: "الحد الأقصى",
      openPortalLabel: "فتح بوابة",
      gmapsSubtitle: "البحث عن جهات اتصال تجارية واستخراجها",
      gmapsIndustryLabel: "المجال",
      gmapsCityLabel: "المدينة",
      gmapsTip: "<strong>بحث</strong> يفتح علامة تبويب واحدة (ثم انتقل إلى <strong>بوابات الوظائف</strong>)، أو استخدم <strong>+ قائمة الانتظار ← تشغيل</strong> لأتمتة عدة مدن.",
      unknownPortal: "غير معروف",
      leadsUnit: "عملاء",
      sessionUnit: "جلسة",
      sessionsUnit: "جلسات",
      portalUnit: "بوابة",
      portalsUnit: "بوابات",
      noDistributionData: "لا توجد بيانات توزيع بعد",
      resumeBannerTitle: "تم مقاطعة الجلسة",
      resumeBannerDesc: "تم حفظ {count} من العملاء. انتقل إلى البوابة وانقر على بدء للاستئناف.",
      conflictBannerTitle: "الاستخراج قيد التشغيل",
      conflictBannerDesc: "الاستخراج نشط على {portal}. انتقل إلى علامة التبويب تلك أو أوقفها للبدء هنا.",
      conflictSwitchBtn: "الانتقال إلى التبويب",
      conflictStopBtn: "إيقاف الجلسة",
      noSuggestions: "لا توجد اقتراحات مطابقة",
      onboardingStep1Title: "الخطوة 1 — افتح بوابة",
      onboardingStep1Desc: "انقر على أي زر بوابة للانتقال إلى موقع بحث عن وظائف. ابحث عن عروض التدريب أولاً.",
      onboardingStep2Title: "الخطوة 2 — حدد الحد",
      onboardingStep2Desc: "اختر عدد العملاء المراد استخراجهم. انقر على الحد الأقصى لاستخراج جميع العروض المتاحة.",
      onboardingStep3Title: "الخطوة 3 — ابدأ الاستخراج",
      onboardingStep3Desc: "انقر على بدء وستقوم الإضافة تلقائياً باستخراج بيانات الشركات والبريد الإلكتروني ومعلومات الاتصال.",
      onboardingSkip: "تخطي",
      onboardingNext: "التالي ←",
      onboardingGotIt: "فهمت!",
      previewFooterHint: "عرض {count} من أصل {total} عميل محتمل • التصدير الكامل عبر Excel",
      selectorDriftStatus: "تحقق من المحددات",
      activitySelectorDrift: "لم يتم العثور على قوائم مطابقة — ربما تغير تخطيط الموقع.",
      toastSelectorDrift: "ربما تغير تصميم البوابة (0 نتائج مطابقة)",
      gmapsQueueAddBtn: "+ إضافة لقائمة الانتظار",
      gmapsQueueRunBtn: "تشغيل القائمة",
      gmapsQueueClearBtn: "مسح",
      gmapsQueueStatusRunning: "قائمة الانتظار {current}/{total}: {label}",
      gmapsQueueAdded: "تمت إضافة {count} عملية بحث للقائمة",
      gmapsQueueStarted: "تم بدء قائمة الانتظار ({count} عمليات بحث)",
      gmapsQueueEmpty: "أضف مجالاً ومدينة واحدة على الأقل أولاً",
      previewSearchPlaceholder: "تصفية الشركة أو الوظيفة أو البريد...",
      previewAllFilter: "الكل",
      previewClearPortalBtn: "مسح العرض",
      previewFilteredHint: "عرض {shown} نتيجة مطابقة (من أصل {total})",
      previewNoMatches: "لا توجد نتائج مطابقة للتصفية",
      toastLeadDeleted: "تم حذف جهة الاتصال",
      toastFilteredCleared: "تم مسح {count} جهة اتصال",
      historyDownloadExcel: "Excel",
      dismissBtn: "إغلاق",
      resetDataTitle: "إعادة تعيين جميع البيانات",
      limitMaxTitle: "تعيين للحد الأقصى من العروض المتاحة",
      copyEmailsTitle: "نسخ جميع رسائل البريد الفريدة",
      replayTourLabel: "جولة سريعة",
      replayTourBtn: "إعادة التشغيل",
      onboardingStep4Title: "الخطوة 4 — الخرائط وقائمة المدن المتعددة",
      onboardingStep4Desc: "انتقل إلى خرائط جوجل لإضافة مجالات ومدن متعددة واستخراج بيانات الشركات تلقائياً.",
      gmapsPerCityLimitLabel: "الحد لكل مدينة",
      gmapsQueueStopped: "تم إيقاف الدفعة — مع الاحتفاظ بالمدن",
      gmapsQueueAllDuplicates: "موجودة بالفعل في القائمة",
      gmapsMultiCitySearchHint: "يتم فتح أول نتيجة — استخدم + إضافة للقائمة لتشغيل جميع المدن",
      detailRole: "الوظيفة",
      detailAddress: "العنوان",
      detailContact: "جهة الاتصال",
      detailPhone: "الهاتف",
      detailPortal: "البوابة",
      detailWebsite: "الموقع",
      previewRemoveLead: "حذف النتيجة",
      clearFilteredTitle: "حذف النتائج المطابقة",
      clearFilteredDesc: "هل أنت متأكد من حذف جميع النتائج المطابقة ({count}) من هذا العرض؟",
      gmapsDeepLookupLabel: "البحث العميق (مواقع الشركات)"
    }
  };

  // src/core/dom.js
  var NAMED_HTML_ENTITIES = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    auml: "ä",
    ouml: "ö",
    uuml: "ü",
    Auml: "Ä",
    Ouml: "Ö",
    Uuml: "Ü",
    szlig: "ß",
    eacute: "é",
    egrave: "è",
    ecirc: "ê",
    aacute: "á",
    agrave: "à",
    acirc: "â",
    ccedil: "ç",
    ndash: "–",
    mdash: "—",
    lsquo: "‘",
    rsquo: "’",
    ldquo: "“",
    rdquo: "”",
    bdquo: "„",
    sbquo: "‚",
    laquo: "«",
    raquo: "»",
    hellip: "…",
    euro: "€",
    copy: "©",
    reg: "®",
    trade: "™",
    bull: "•",
    middot: "·",
    plusmn: "±",
    times: "×",
    divide: "÷",
    commat: "@",
    period: ".",
    sol: "/",
    colon: ":",
    num: "#"
  };
  function decodeHtmlEntities(str) {
    if (!str) return "";
    return String(str).replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g, (full, entity) => {
      if (entity[0] === "#") {
        const isHex = entity[1] === "x" || entity[1] === "X";
        const code = parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
        return Number.isFinite(code) && code >= 0 && code <= 1114111 ? String.fromCodePoint(code) : full;
      }
      return Object.prototype.hasOwnProperty.call(NAMED_HTML_ENTITIES, entity) ? NAMED_HTML_ENTITIES[entity] : full;
    });
  }
  function createSvgIcon({ width = 16, height = 16, viewBox = "0 0 24 24", strokeWidth = 2, children = [] } = {}) {
    const ns = "http://www.w3.org/2000/svg";
    const makeNode = (tag) => typeof document.createElementNS === "function" ? document.createElementNS(ns, tag) : document.createElement(tag);
    const svg = makeNode("svg");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", String(strokeWidth));
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    for (const [tag, attrs] of children) {
      const child = makeNode(tag);
      for (const [k, v] of Object.entries(attrs)) {
        child.setAttribute(k, String(v));
      }
      svg.appendChild(child);
    }
    return svg;
  }

  // src/core/email.js
  var EMAIL_VALIDATION_REGEX = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9]+(?:[.\-][a-zA-Z0-9]+)*\.[a-zA-Z]{2,}$/;

  // src/popup/export.js
  function _decodeEntities(str) {
    return decodeHtmlEntities(str);
  }
  function _splitAddress(raw) {
    const addr = (raw || "").trim();
    const threePartMatch = addr.match(/^(.+?),\s*(?:(?:D|DE|A|AT|CH)[-\s]?)?(\d{4,5}),\s*([^\d,].+)$/i);
    if (threePartMatch) {
      return {
        street: threePartMatch[1].trim(),
        plz: threePartMatch[2],
        city: threePartMatch[3].trim()
      };
    }
    const match = addr.match(/^(.+?),\s*(?:(?:D|DE|A|AT|CH)[-\s]?)?(\d{4,5})\s+([^\d,].+)$/i);
    if (match) {
      return { street: match[1].trim(), plz: match[2], city: match[3].trim() };
    }
    const noComma = addr.match(/^(.+?)\s+(?:(?:D|DE|A|AT|CH)[-\s]?)?(\d{4,5})\s+([^\d,].+)$/i);
    if (noComma) {
      return {
        street: noComma[1].trim(),
        plz: noComma[2],
        city: noComma[3].trim()
      };
    }
    const plzOnly = addr.match(/^(?:(?:D|DE|A|AT|CH)[-\s]?)?(\d{4,5})(?:,\s*|\s+)([^\d,].+)$/i);
    if (plzOnly) {
      return { street: "", plz: plzOnly[1], city: plzOnly[2].trim() };
    }
    const trailingPlz = addr.match(/^(.+?),\s*(?:(?:D|DE|A|AT|CH)[-\s]?)?(\d{4,5})$/i);
    if (trailingPlz) {
      return { street: trailingPlz[1].trim(), plz: trailingPlz[2], city: "" };
    }
    const hasStreetMarker = (s) => /\b(str|str\.|straße|strasse|weg|allee|platz|gasse|ring|damm|ufer|chaussee|zeile|hof|markt)\b/i.test(s);
    const commaTwoParts = addr.match(/^(.+?),\s*([^\d,]{2,})$/);
    if (commaTwoParts) {
      const left = commaTwoParts[1].trim();
      const right = commaTwoParts[2].trim();
      if ((hasStreetMarker(left) || /\d/.test(left)) && !/\b(remote|deutschlandweit|bundesweit|homeoffice)\b/i.test(right)) {
        return { street: left, plz: "", city: right };
      }
    }
    const isSpecialLocation = /\b(remote|deutschlandweit|bundesweit|homeoffice|standort|nach vereinbarung)\b|\//i.test(
      addr
    );
    if (!/\d/.test(addr) && !hasStreetMarker(addr) && !isSpecialLocation && addr.length > 0) {
      return { street: "", plz: "", city: addr };
    }
    return { street: addr, plz: "", city: "" };
  }
  function _cleanPhone(raw) {
    return (raw || "").replace(/^(?:telefon|t[eé]l[eé]phone|tel|fon|phone)\b[.:]*\s*/i, "").replace(/\s*Gratis anrufen!?\s*$/i, "").replace(/\s+/g, " ").trim();
  }
  function _deduplicateData(data) {
    const seenEmails = /* @__PURE__ */ new Set();
    const seenCompanyAddr = /* @__PURE__ */ new Set();
    return data.filter((row) => {
      const company = (row.company || "").trim();
      if (!company) return false;
      const email = (row.email || "").trim().toLowerCase();
      if (email) {
        if (seenEmails.has(email)) return false;
        seenEmails.add(email);
        return true;
      }
      const key = `${company.toLowerCase().replace(/\s+/g, " ")}|${(row.address || "").trim().toLowerCase().replace(/\s+/g, " ")}`;
      if (seenCompanyAddr.has(key)) return false;
      seenCompanyAddr.add(key);
      return true;
    });
  }
  var _exportHeaders = [
    "Company Name",
    "Job Title",
    "Email",
    "Street",
    "PLZ",
    "City",
    "Contact Person",
    "Website",
    "Telephone",
    "Source Portal",
    "Extracted Date"
  ];
  function _rowToArray(row) {
    const contact = _decodeEntities(row.contact || "");
    const addr = _splitAddress(_decodeEntities(row.address || ""));
    return [
      _decodeEntities(row.company || ""),
      _decodeEntities(row.jobTitle || ""),
      row.email || "",
      addr.street,
      addr.plz,
      addr.city,
      contact,
      row.website || row.link || "",
      _cleanPhone(row.phone),
      row.source || "",
      row.extractedAt || ""
    ];
  }
  function _extractUniqueEmails(data) {
    const emails = /* @__PURE__ */ new Set();
    (data || []).forEach((row) => {
      const raw = (row.email || "").trim().toLowerCase();
      if (raw && EMAIL_VALIDATION_REGEX.test(raw)) {
        emails.add(raw);
      }
    });
    return Array.from(emails);
  }
  function copyEmailsToClipboard(data) {
    const uniqueEmails = _extractUniqueEmails(data);
    if (uniqueEmails.length === 0) {
      return Promise.resolve({ success: false, count: 0, text: "" });
    }
    const formatted = uniqueEmails.join(", ");
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(formatted).then(() => ({
          success: true,
          count: uniqueEmails.length,
          text: formatted
        }));
      } else if (typeof document !== "undefined") {
        const textarea = document.createElement("textarea");
        textarea.value = formatted;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        return Promise.resolve({ success: true, count: uniqueEmails.length, text: formatted });
      }
      return Promise.resolve({ success: false, count: uniqueEmails.length, text: formatted, error: "No clipboard API" });
    } catch (err) {
      console.error("Failed to copy emails to clipboard:", err);
      return Promise.resolve({ success: false, count: uniqueEmails.length, text: formatted, error: err });
    }
  }
  function downloadExcel(data) {
    if (typeof XLSX === "undefined") {
      console.error("SheetJS not loaded — cannot export Excel.");
      return;
    }
    data = _deduplicateData(data);
    const dataRows = data.map(_rowToArray);
    const rows = [_exportHeaders, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = _exportHeaders.map((h, colIdx) => {
      let maxLen = h.length;
      for (let r = 0; r < dataRows.length; r++) {
        const cellLen = String(dataRows[r][colIdx] || "").length;
        if (cellLen > maxLen) maxLen = cellLen;
      }
      return { wch: Math.min(maxLen + 2, 40) };
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "AutoAzubi Leads");
    XLSX.writeFile(wb, `autoazubi_leads_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.xlsx`);
  }

  // src/popup/toast.js
  var _toastIconSpecs = {
    success: [
      ["path", { d: "M22 11.08V12a10 10 0 1 1-5.93-9.14" }],
      ["polyline", { points: "22 4 12 14.01 9 11.01" }]
    ],
    error: [
      ["circle", { cx: 12, cy: 12, r: 10 }],
      ["line", { x1: 15, y1: 9, x2: 9, y2: 15 }],
      ["line", { x1: 9, y1: 9, x2: 15, y2: 15 }]
    ],
    warning: [
      ["path", { d: "M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" }],
      ["line", { x1: 12, y1: 9, x2: 12, y2: 13 }],
      ["line", { x1: 12, y1: 17, x2: 12.01, y2: 17 }]
    ],
    info: [
      ["circle", { cx: 12, cy: 12, r: 10 }],
      ["line", { x1: 12, y1: 16, x2: 12, y2: 12 }],
      ["line", { x1: 12, y1: 8, x2: 12.01, y2: 8 }]
    ]
  };
  var MAX_VISIBLE_TOASTS = 3;
  function showToast(container, message, type = "info", duration = 4e3) {
    if (!container) return;
    while (container.children && container.children.length >= MAX_VISIBLE_TOASTS) {
      container.firstElementChild?.remove();
    }
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.setAttribute("role", type === "error" || type === "warning" ? "alert" : "status");
    const iconDiv = document.createElement("div");
    iconDiv.className = "toast-icon";
    iconDiv.appendChild(
      createSvgIcon({
        width: 16,
        height: 16,
        strokeWidth: 2.5,
        children: _toastIconSpecs[type] || _toastIconSpecs.info
      })
    );
    const msgSpan = document.createElement("span");
    msgSpan.className = "toast-msg";
    msgSpan.textContent = message;
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "toast-close";
    closeBtn.textContent = "×";
    closeBtn.setAttribute("aria-label", "Dismiss");
    const progressDiv = document.createElement("div");
    progressDiv.className = "toast-progress";
    const progressBar = document.createElement("div");
    progressBar.className = "toast-progress-bar";
    progressDiv.appendChild(progressBar);
    toast.append(iconDiv, msgSpan, closeBtn, progressDiv);
    container.appendChild(toast);
    let dismissed = false;
    let remaining = duration;
    let startTs = Date.now();
    let hideTimer = null;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      clearTimeout(hideTimer);
      toast.classList.remove("toast-show");
      toast.classList.add("toast-hide");
      setTimeout(() => toast.remove(), 250);
    };
    const startTimer = (ms) => {
      startTs = Date.now();
      clearTimeout(hideTimer);
      if (progressBar) {
        progressBar.style.transition = `width ${ms}ms linear`;
        requestAnimationFrame(() => progressBar.style.width = "0%");
      }
      hideTimer = setTimeout(dismiss, ms);
    };
    toast.addEventListener("mouseenter", () => {
      clearTimeout(hideTimer);
      remaining = Math.max(400, remaining - (Date.now() - startTs));
      if (progressBar) {
        const pct = Math.max(0, Math.min(100, remaining / duration * 100));
        progressBar.style.transition = "none";
        progressBar.style.width = `${pct}%`;
      }
    });
    toast.addEventListener("mouseleave", () => {
      if (!dismissed) startTimer(remaining);
    });
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      dismiss();
    });
    toast.addEventListener("click", dismiss);
    requestAnimationFrame(() => toast.classList.add("toast-show"));
    startTimer(duration);
  }

  // src/popup/history.js
  var PopupHistory = {
    _portalColors: {
      Arbeitsagentur: "#6366f1",
      "Ausbildung.de": "#3b82f6",
      "Aubi-Plus.de": "#10b981",
      "Azubi.de": "#f59e0b",
      "Google Maps": "#06b6d4",
      DasÖrtliche: "#06b6d4",
      Unknown: "#8b5cf6"
    },
    _getOrMigrateStats(storageResult, historyList) {
      if (storageResult && storageResult.lifetimeStats && typeof storageResult.lifetimeStats.totalLeads === "number") {
        return storageResult.lifetimeStats;
      }
      const stats = {
        totalLeads: 0,
        totalChecked: 0,
        sessionsCount: 0,
        portalStats: {}
      };
      const history = historyList || storageResult.scrapingHistory || [];
      history.forEach((s) => {
        const p = s.portal || "Unknown";
        const leads = s.leadsFound || 0;
        const checked = s.totalChecked || leads;
        stats.totalLeads += leads;
        stats.totalChecked += checked;
        stats.sessionsCount += 1;
        if (!stats.portalStats[p]) {
          stats.portalStats[p] = { leads: 0, checked: 0 };
        }
        stats.portalStats[p].leads += leads;
        stats.portalStats[p].checked += checked;
      });
      return stats;
    },
    render(listEl, emptyEl, currentLang, options = {}) {
      if (!listEl || !emptyEl) return;
      chrome.storage.local.get(
        ["scrapingHistory", "lifetimeStats", "scrapedData", "sessionDatasets", "uiLang"],
        (result) => {
          const browserCode = typeof navigator !== "undefined" && navigator.language && navigator.language.slice(0, 2).toLowerCase() || "en";
          const lang = currentLang || result.uiLang || (["de", "fr", "ar", "en"].includes(browserCode) ? browserCode : "en");
          const localeMap = { de: "de-DE", fr: "fr-FR", ar: "ar-SA", en: "en-US" };
          const activeLocale = localeMap[lang] || "en-US";
          const history = result.scrapingHistory || [];
          const stats = this._getOrMigrateStats(result, history);
          const sessionDatasets = result.sessionDatasets || {};
          const liveData = Array.isArray(result.scrapedData) ? result.scrapedData : [];
          const strings = AutoAzubiI18n[lang] || AutoAzubiI18n.en || {};
          const getStr = (key, fallback) => strings[key] || fallback || key;
          this._renderLifetimeDashboard(stats, history, getStr);
          if (history.length === 0) {
            emptyEl.classList.remove("hidden");
            listEl.querySelectorAll(".history-card").forEach((c) => c.remove());
            return;
          }
          emptyEl.classList.add("hidden");
          listEl.querySelectorAll(".history-card").forEach((c) => c.remove());
          history.forEach((s) => {
            const date = new Date(s.date);
            const dateStr = date.toLocaleDateString(activeLocale, {
              day: "2-digit",
              month: "short",
              year: "numeric"
            });
            const timeStr = date.toLocaleTimeString(activeLocale, {
              hour: "2-digit",
              minute: "2-digit"
            });
            const dur = this.formatDuration(s.durationMs || 0);
            const speed = s.durationMs > 6e3 ? (s.leadsFound / (s.durationMs / 6e4)).toFixed(1) + "/min" : "—";
            const card = document.createElement("div");
            card.className = "history-card";
            const dot = document.createElement("div");
            dot.className = "timeline-dot";
            const pColor = this._portalColors[s.portal] || this._portalColors.Unknown;
            dot.style.background = pColor;
            const body = document.createElement("div");
            body.className = "timeline-body";
            const top = document.createElement("div");
            top.className = "timeline-top";
            const badge = document.createElement("span");
            badge.className = "history-portal-badge";
            badge.textContent = s.portal || getStr("unknownPortal", "Unknown");
            badge.style.color = pColor;
            badge.style.background = `${pColor}18`;
            const leadsSpan = document.createElement("span");
            leadsSpan.className = "history-leads-count";
            leadsSpan.textContent = s.leadsFound + " ";
            const unitSpan = document.createElement("span");
            unitSpan.className = "history-leads-unit";
            unitSpan.textContent = getStr("leadsUnit", "leads");
            leadsSpan.appendChild(unitSpan);
            top.append(badge, leadsSpan);
            const meta = document.createElement("div");
            meta.className = "timeline-meta";
            const timeSpan = document.createElement("span");
            timeSpan.textContent = `${timeStr} · ${dateStr}`;
            const pills = document.createElement("span");
            pills.className = "timeline-pills";
            const speedPill = document.createElement("span");
            speedPill.className = "timeline-pill";
            speedPill.textContent = speed;
            const durPill = document.createElement("span");
            durPill.className = "timeline-pill";
            durPill.textContent = dur;
            pills.append(speedPill, durPill);
            meta.append(timeSpan, pills);
            body.append(top, meta);
            const sessionLeads = (Array.isArray(sessionDatasets[s.id]) && sessionDatasets[s.id].length > 0 ? sessionDatasets[s.id] : liveData.filter((d) => d && d.sessionId === s.id)) || [];
            if (sessionLeads.length > 0) {
              const actions = document.createElement("div");
              actions.className = "history-export-actions";
              const xlsxBtn = document.createElement("button");
              xlsxBtn.type = "button";
              xlsxBtn.className = "history-export-btn";
              xlsxBtn.dataset.exportFormat = "xlsx";
              xlsxBtn.textContent = `↓ ${getStr("historyDownloadExcel", "Excel")}`;
              xlsxBtn.addEventListener("click", () => {
                if (options.onExportExcel) options.onExportExcel(sessionLeads, s);
                else downloadExcel(sessionLeads);
              });
              actions.appendChild(xlsxBtn);
              body.appendChild(actions);
            }
            card.append(dot, body);
            listEl.appendChild(card);
          });
        }
      );
    },
    _renderLifetimeDashboard(stats, history, getStr) {
      const totalLeadsEl = document.getElementById("lifetime-total-leads");
      const discoveryRateEl = document.getElementById("lifetime-discovery-rate");
      const totalSessionsEl = document.getElementById("lifetime-total-sessions");
      const sessionsBadgeEl = document.getElementById("lifetime-sessions-badge");
      const portalDistSummaryEl = document.getElementById("portal-dist-summary");
      const portalDistBarEl = document.getElementById("portal-dist-bar");
      const portalDistLegendEl = document.getElementById("portal-dist-legend");
      const totalLeads = stats.totalLeads || 0;
      const totalChecked = stats.totalChecked || totalLeads;
      const totalSessions = stats.sessionsCount || (history ? history.length : 0);
      if (totalLeadsEl) totalLeadsEl.textContent = totalLeads.toLocaleString();
      if (discoveryRateEl) {
        if (totalChecked > 0 && totalLeads > 0) {
          const rate = Math.min(100, Math.round(totalLeads / totalChecked * 100));
          discoveryRateEl.textContent = `${rate}%`;
        } else if (totalLeads > 0) {
          discoveryRateEl.textContent = "100%";
        } else {
          discoveryRateEl.textContent = "—";
        }
      }
      if (totalSessionsEl) totalSessionsEl.textContent = String(totalSessions);
      if (sessionsBadgeEl) {
        sessionsBadgeEl.textContent = `${totalSessions} ${totalSessions === 1 ? getStr("sessionUnit", "session") : getStr("sessionsUnit", "sessions")}`;
      }
      const portalMap = stats.portalStats || {};
      const portalEntries = Object.entries(portalMap).filter(([, data]) => data.leads > 0);
      if (portalDistSummaryEl) {
        portalDistSummaryEl.textContent = `${portalEntries.length} ${portalEntries.length === 1 ? getStr("portalUnit", "portal") : getStr("portalsUnit", "portals")}`;
      }
      if (portalDistBarEl) {
        portalDistBarEl.replaceChildren();
        if (totalLeads === 0 || portalEntries.length === 0) {
          const emptySeg = document.createElement("div");
          emptySeg.className = "portal-dist-segment portal-dist-segment--empty";
          emptySeg.style.width = "100%";
          portalDistBarEl.appendChild(emptySeg);
        } else {
          portalEntries.sort((a, b) => b[1].leads - a[1].leads);
          portalEntries.forEach(([portal, data]) => {
            const pct = Math.max(1, (data.leads / totalLeads * 100).toFixed(1));
            const seg = document.createElement("div");
            seg.className = "portal-dist-segment";
            seg.style.width = `${pct}%`;
            const color = this._portalColors[portal] || this._portalColors.Unknown;
            seg.style.backgroundColor = color;
            seg.title = `${portal}: ${data.leads} ${getStr("leadsUnit", "leads")} (${pct}%)`;
            portalDistBarEl.appendChild(seg);
          });
        }
      }
      if (portalDistLegendEl) {
        portalDistLegendEl.replaceChildren();
        if (totalLeads === 0 || portalEntries.length === 0) {
          const emptyMsg = document.createElement("div");
          emptyMsg.className = "portal-dist-empty";
          emptyMsg.textContent = getStr("noDistributionData", "No distribution data yet");
          portalDistLegendEl.appendChild(emptyMsg);
        } else {
          portalEntries.forEach(([portal, data]) => {
            const pct = Math.round(data.leads / totalLeads * 100);
            const color = this._portalColors[portal] || this._portalColors.Unknown;
            const item = document.createElement("div");
            item.className = "portal-legend-item";
            const dot = document.createElement("span");
            dot.className = "portal-legend-dot";
            dot.style.backgroundColor = color;
            const name = document.createElement("span");
            name.className = "portal-legend-name";
            name.textContent = portal;
            const count = document.createElement("span");
            count.className = "portal-legend-count";
            count.textContent = data.leads.toLocaleString();
            const pill = document.createElement("span");
            pill.className = "portal-legend-pct";
            pill.textContent = `${pct}%`;
            pill.style.color = color;
            pill.style.backgroundColor = `${color}15`;
            item.append(dot, name, count, pill);
            portalDistLegendEl.appendChild(item);
          });
        }
      }
    },
    formatDuration(ms) {
      const totalSec = Math.floor(ms / 1e3);
      const min = Math.floor(totalSec / 60);
      const sec = totalSec % 60;
      if (min === 0) return `${sec}s`;
      return `${min}m ${sec}s`;
    }
  };

  // src/popup/metrics.js
  var PopupMetrics = {
    _etaInterval: null,
    _scrapeStartTime: null,
    _lastKnownCount: 0,
    _elapsedTimeEl: null,
    _scrapeSpeedEl: null,
    _etaTimeEl: null,
    _limitInput: null,
    _getI18nString: null,
    init({ elapsedTime, scrapeSpeed, etaTime, limitInput, getI18nString }) {
      this._elapsedTimeEl = elapsedTime;
      this._scrapeSpeedEl = scrapeSpeed;
      this._etaTimeEl = etaTime;
      this._limitInput = limitInput;
      this._getI18nString = getI18nString || ((key) => key);
    },
    startEtaTimer() {
      chrome.storage.local.get(["scrapeStartTime"], (result) => {
        this._scrapeStartTime = result.scrapeStartTime || Date.now();
        if (!result.scrapeStartTime) {
          chrome.storage.local.set({ scrapeStartTime: this._scrapeStartTime });
        }
        this.stopEtaTimer();
        this._etaInterval = setInterval(() => this._tickElapsed(), 1e3);
        this._tickElapsed();
      });
    },
    stopEtaTimer() {
      if (this._etaInterval) {
        clearInterval(this._etaInterval);
        this._etaInterval = null;
      }
    },
    resetDisplay() {
      if (this._elapsedTimeEl) this._elapsedTimeEl.textContent = "0:00";
      if (this._scrapeSpeedEl) this._scrapeSpeedEl.textContent = "—";
      if (this._etaTimeEl) this._etaTimeEl.textContent = "—";
      this._scrapeStartTime = null;
      this._lastKnownCount = 0;
      chrome.storage.local.remove(["scrapeStartTime", "finalElapsed", "finalSpeed"]);
    },
    _tickElapsed() {
      if (!this._scrapeStartTime || !this._elapsedTimeEl) return;
      const elapsed = Math.floor((Date.now() - this._scrapeStartTime) / 1e3);
      this._elapsedTimeEl.textContent = this._formatTimer(elapsed);
    },
    updateMetrics(count, sessionCount = count) {
      if (!this._scrapeStartTime) return;
      this._lastKnownCount = count;
      const elapsedSec = (Date.now() - this._scrapeStartTime) / 1e3;
      const measuredCount = sessionCount !== void 0 && sessionCount !== null ? sessionCount : count;
      if (this._scrapeSpeedEl && elapsedSec >= 2 && measuredCount > 0) {
        const speed = measuredCount / elapsedSec * 60;
        this._scrapeSpeedEl.textContent = speed.toFixed(1) + (this._getI18nString("metricsPerMin") || "/min");
      }
      const target = parseInt(this._limitInput?.value) || 50;
      if (this._etaTimeEl && count >= target) {
        this._etaTimeEl.textContent = this._getI18nString("metricsDone") || "Done";
      } else if (this._etaTimeEl && measuredCount > 0 && count < target && elapsedSec > 0) {
        const rate = measuredCount / elapsedSec;
        const remaining = (target - count) / rate;
        this._etaTimeEl.textContent = "~" + this._formatTimer(Math.ceil(remaining));
      }
    },
    saveFinalMetrics(count, sessionCount = count) {
      if (!this._scrapeStartTime) return;
      const elapsedSec = (Date.now() - this._scrapeStartTime) / 1e3;
      const elapsedMin = elapsedSec / 60;
      const measuredCount = sessionCount !== void 0 && sessionCount !== null ? sessionCount : count;
      const finalElapsed = this._formatTimer(Math.floor(elapsedSec));
      const finalSpeed = elapsedMin > 0.1 ? (measuredCount / elapsedMin).toFixed(1) + (this._getI18nString("metricsPerMin") || "/min") : "—";
      chrome.storage.local.set({ finalElapsed, finalSpeed });
      if (this._elapsedTimeEl) this._elapsedTimeEl.textContent = finalElapsed;
      if (this._scrapeSpeedEl) this._scrapeSpeedEl.textContent = finalSpeed;
      if (this._etaTimeEl) this._etaTimeEl.textContent = this._getI18nString("metricsDone") || "Done";
    },
    restoreFinished(metricsRow, storageResult) {
      if (!metricsRow) return;
      const elapsed = storageResult.finalElapsed;
      const speed = storageResult.finalSpeed;
      if (elapsed || speed) {
        metricsRow.classList.remove("hidden");
        if (this._elapsedTimeEl) this._elapsedTimeEl.textContent = elapsed || "—";
        if (this._scrapeSpeedEl) this._scrapeSpeedEl.textContent = speed || "—";
        if (this._etaTimeEl) this._etaTimeEl.textContent = this._getI18nString("metricsDone") || "Done";
      } else {
        metricsRow.classList.add("hidden");
      }
    },
    _formatTimer(totalSec) {
      const min = Math.floor(totalSec / 60);
      const sec = totalSec % 60;
      return `${min}:${sec.toString().padStart(2, "0")}`;
    }
  };

  // src/background/queue.js
  var GMAPS_QUEUE_STORAGE_KEY = "gmapsQueue";
  var GMAPS_BATCH_STATE_KEY = "gmapsBatchState";
  var MAX_QUEUE_ITEMS = 50;
  function parseCommaTokens(raw) {
    if (!raw || typeof raw !== "string") return [];
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const part of raw.split(/[,;\n]+/)) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(trimmed);
    }
    return out;
  }
  function buildGoogleMapsSearchUrl(keyword, city) {
    const kw = (keyword || "").trim();
    const c = (city || "").trim();
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(kw)}+in+${encodeURIComponent(c)}`;
  }
  function buildGmapsQueueItems(industriesInput, citiesInput, existingQueue = []) {
    const industries = Array.isArray(industriesInput) ? industriesInput : parseCommaTokens(industriesInput);
    const cities = Array.isArray(citiesInput) ? citiesInput : parseCommaTokens(citiesInput);
    const items = Array.isArray(existingQueue) ? [...existingQueue] : [];
    const seenPairs = new Set(items.map((it) => `${(it.keyword || "").toLowerCase()}|${(it.city || "").toLowerCase()}`));
    for (const kw of industries) {
      for (const city of cities) {
        if (items.length >= MAX_QUEUE_ITEMS) break;
        const key = `${kw.toLowerCase()}|${city.toLowerCase()}`;
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);
        items.push({
          keyword: kw,
          city,
          url: buildGoogleMapsSearchUrl(kw, city)
        });
      }
      if (items.length >= MAX_QUEUE_ITEMS) break;
    }
    return items;
  }

  // src/popup/gmaps.js
  function applyTokenSelection(currentVal, pickedItem) {
    if (!currentVal || !/[,;]/.test(currentVal)) return pickedItem;
    const parts = currentVal.split(/([,;]\s*)/);
    parts[parts.length - 1] = pickedItem;
    return parts.join("");
  }
  var PopupGmaps = {
    INDUSTRIES: [
      "Systemintegration",
      "Softwareentwicklung",
      "Netzwerktechnik",
      "IT",
      "Pflege",
      "Klinik",
      "Krankenhaus",
      "Pflegedienst",
      "Altenpflege",
      "Sanitär",
      "Heizung",
      "Elektriker",
      "Einzelhandel",
      "Restaurant",
      "Gastro",
      "Hotel",
      "Spedition",
      "KFZ",
      "Automobil",
      "Marketing",
      "Handwerk"
    ],
    CITIES: [
      "Berlin",
      "München",
      "Hamburg",
      "Köln",
      "Frankfurt",
      "Stuttgart",
      "Düsseldorf",
      "Leipzig",
      "Dortmund",
      "Essen",
      "Bremen",
      "Dresden",
      "Hannover",
      "Nürnberg",
      "Duisburg",
      "Bochum",
      "Wuppertal",
      "Bielefeld",
      "Bonn",
      "Münster",
      "Karlsruhe",
      "Mannheim",
      "Augsburg",
      "Wiesbaden"
    ],
    INDUSTRY_HINTS: {
      Pflege: { en: "Healthcare / Care", fr: "Santé / Soins", ar: "الرعاية الصحية" },
      Klinik: { en: "Clinic", fr: "Clinique", ar: "عيادة" },
      Krankenhaus: { en: "Hospital", fr: "Hôpital", ar: "مستشفى" },
      Pflegedienst: { en: "Nursing Service", fr: "Soins à domicile", ar: "خدمات التمريض" },
      Altenpflege: { en: "Elder Care", fr: "Gériatrie", ar: "رعاية المسنين" },
      Sanitär: { en: "Plumbing / HVAC", fr: "Plomberie / Chauffage", ar: "السباكة" },
      Heizung: { en: "Heating", fr: "Chauffage", ar: "التدفئة" },
      Elektriker: { en: "Electrician", fr: "Électricien", ar: "كهربائي" },
      Einzelhandel: { en: "Retail", fr: "Commerce de détail", ar: "التجزئة" },
      Spedition: { en: "Logistics / Freight", fr: "Logistique", ar: "الشحن واللوجستيات" },
      Handwerk: { en: "Trades / Crafts", fr: "Artisanat", ar: "الحرف اليدوية" },
      Systemintegration: { en: "IT Systems", fr: "Systèmes IT", ar: "تكنولوجيا المعلومات" },
      Softwareentwicklung: { en: "Software Dev", fr: "Dév. logiciel", ar: "تطوير البرمجيات" },
      Netzwerktechnik: { en: "Networking", fr: "Réseaux", ar: "هندسة الشبكات" }
    },
    setupAutocomplete(inputEl, dropdownEl, list, onSelect, getI18nString, options = {}) {
      if (!inputEl || !dropdownEl) return;
      let selectedIndex = -1;
      const _getStr = getI18nString || ((key) => key);
      const getHintMap = options.getHints || (() => null);
      function setExpanded(isOpen) {
        inputEl.setAttribute("aria-expanded", isOpen ? "true" : "false");
      }
      function updateSelection(items) {
        items.forEach((it, idx) => {
          const isActive = idx === selectedIndex;
          it.classList.toggle("active", isActive);
          it.setAttribute("aria-selected", isActive ? "true" : "false");
          if (isActive) {
            it.scrollIntoView({ block: "nearest" });
          }
        });
      }
      function renderOptions(filterText = "") {
        const segment = filterText.split(/[,;]/).pop() || "";
        const query = segment.toLowerCase().trim();
        const hints = getHintMap();
        const lang = document && document.documentElement && document.documentElement.lang || "en";
        const matches = list.filter((item) => {
          if (item.toLowerCase().includes(query)) return true;
          const localizedHint = hints && hints[item] && hints[item][lang];
          return localizedHint ? localizedHint.toLowerCase().includes(query) : false;
        });
        dropdownEl.replaceChildren();
        selectedIndex = -1;
        if (matches.length === 0) {
          const empty = document.createElement("div");
          empty.className = "gmaps-autocomplete-item--empty";
          empty.textContent = _getStr("noSuggestions") || "No matching suggestions";
          dropdownEl.appendChild(empty);
        } else {
          matches.forEach((item) => {
            const div = document.createElement("div");
            div.className = "gmaps-autocomplete-item";
            div.setAttribute("role", "option");
            div.setAttribute("aria-selected", "false");
            div.dataset.value = item;
            const localizedHint = hints && hints[item] && lang !== "de" && hints[item][lang];
            div.textContent = localizedHint ? `${item} · ${localizedHint}` : item;
            div.addEventListener("mousedown", (e) => {
              e.preventDefault();
              inputEl.value = applyTokenSelection(inputEl.value, item);
              dropdownEl.classList.add("hidden");
              setExpanded(false);
              if (onSelect) onSelect(item);
            });
            dropdownEl.appendChild(div);
          });
        }
        dropdownEl.classList.remove("hidden");
        setExpanded(true);
      }
      inputEl.addEventListener("focus", () => {
        renderOptions(inputEl.value);
      });
      inputEl.addEventListener("input", () => {
        renderOptions(inputEl.value);
      });
      inputEl.addEventListener("keydown", (e) => {
        const items = dropdownEl.querySelectorAll(".gmaps-autocomplete-item");
        if (dropdownEl.classList.contains("hidden") || items.length === 0) return;
        if (e.key === "ArrowDown") {
          e.preventDefault();
          selectedIndex = (selectedIndex + 1) % items.length;
          updateSelection(items);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          selectedIndex = (selectedIndex - 1 + items.length) % items.length;
          updateSelection(items);
        } else if (e.key === "Enter") {
          if (selectedIndex >= 0 && selectedIndex < items.length) {
            e.preventDefault();
            const chosen = items[selectedIndex].dataset?.value || items[selectedIndex].textContent;
            inputEl.value = applyTokenSelection(inputEl.value, chosen);
            dropdownEl.classList.add("hidden");
            setExpanded(false);
            if (onSelect) onSelect(chosen);
          }
        } else if (e.key === "Escape") {
          dropdownEl.classList.add("hidden");
          setExpanded(false);
        }
      });
      document.addEventListener("click", (e) => {
        if (!inputEl.contains(e.target) && !dropdownEl.contains(e.target)) {
          dropdownEl.classList.add("hidden");
          setExpanded(false);
        }
      });
    },
    _queueStatusEl: null,
    _getI18nString: null,
    _onBatchStateChange: null,
    updateQueueStatus(state) {
      if (this._onBatchStateChange) {
        this._onBatchStateChange(Boolean(state && state.active));
      }
      if (!this._queueStatusEl) return;
      if (state && state.active && state.total > 0) {
        const tpl = this._getI18nString ? this._getI18nString("gmapsQueueStatusRunning") : "";
        const text = (tpl && tpl !== "gmapsQueueStatusRunning" ? tpl : "Queue {current}/{total}: {label}").replace("{current}", String((state.currentIndex || 0) + 1)).replace("{total}", String(state.total)).replace("{label}", state.currentLabel || "");
        this._queueStatusEl.textContent = text;
        this._queueStatusEl.classList.remove("hidden");
      } else {
        this._queueStatusEl.classList.add("hidden");
      }
    },
    init(opts) {
      const {
        keywordInput,
        cityInput,
        keywordDropdown,
        cityDropdown,
        searchBtn,
        queueListEl,
        queueAddBtn,
        queueRunBtn,
        queueStopBtn,
        queueClearBtn,
        queueStatusEl,
        gmapsLimitInput,
        getLimit,
        onLimitChange,
        getSettings,
        toastContainer,
        getI18nString,
        onSearchComplete
      } = opts;
      this._queueStatusEl = queueStatusEl || null;
      this._getI18nString = getI18nString || ((k) => k);
      let queueItems = [];
      let batchActive = false;
      const renderQueue = () => {
        if (queueRunBtn) {
          queueRunBtn.disabled = queueItems.length === 0 || batchActive;
          queueRunBtn.classList.toggle("hidden", batchActive);
        }
        if (queueStopBtn) {
          queueStopBtn.classList.toggle("hidden", !batchActive);
          queueStopBtn.disabled = !batchActive;
        }
        if (queueClearBtn) {
          queueClearBtn.disabled = queueItems.length === 0 && !batchActive;
        }
        if (!queueListEl) return;
        queueListEl.replaceChildren();
        if (queueItems.length === 0) {
          queueListEl.classList.add("hidden");
          return;
        }
        queueListEl.classList.remove("hidden");
        const frag = document.createDocumentFragment();
        queueItems.forEach((item, idx) => {
          const chip = document.createElement("span");
          chip.className = "gmaps-queue-chip";
          const label = document.createElement("span");
          label.textContent = `${item.keyword} · ${item.city}`;
          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "gmaps-queue-chip-remove";
          removeBtn.textContent = "×";
          removeBtn.setAttribute("aria-label", `Remove ${item.keyword} ${item.city}`);
          removeBtn.addEventListener("click", () => {
            queueItems.splice(idx, 1);
            chrome.storage.local.set({ [GMAPS_QUEUE_STORAGE_KEY]: queueItems }, renderQueue);
          });
          chip.append(label, removeBtn);
          frag.appendChild(chip);
        });
        queueListEl.appendChild(frag);
      };
      this._onBatchStateChange = (isActive) => {
        batchActive = Boolean(isActive);
        renderQueue();
      };
      this.setupAutocomplete(
        keywordInput,
        keywordDropdown,
        this.INDUSTRIES,
        () => {
          if (cityInput && !cityInput.value.trim()) {
            cityInput.focus();
          }
        },
        getI18nString,
        { getHints: () => this.INDUSTRY_HINTS }
      );
      this.setupAutocomplete(cityInput, cityDropdown, this.CITIES, null, getI18nString);
      if (gmapsLimitInput && getLimit) {
        gmapsLimitInput.value = String(getLimit());
        const syncFromGmaps = () => {
          const val = Math.max(1, parseInt(gmapsLimitInput.value, 10) || 50);
          if (onLimitChange) onLimitChange(val);
        };
        gmapsLimitInput.addEventListener("input", syncFromGmaps);
        gmapsLimitInput.addEventListener("change", syncFromGmaps);
      }
      chrome.storage.local.get(
        ["lastGmapsKw", "lastGmapsCity", GMAPS_QUEUE_STORAGE_KEY, GMAPS_BATCH_STATE_KEY],
        (res) => {
          if (res.lastGmapsKw && keywordInput && !keywordInput.value) {
            keywordInput.value = res.lastGmapsKw;
          }
          if (res.lastGmapsCity && cityInput && !cityInput.value) {
            cityInput.value = res.lastGmapsCity;
          }
          if (Array.isArray(res[GMAPS_QUEUE_STORAGE_KEY])) {
            queueItems = res[GMAPS_QUEUE_STORAGE_KEY];
          }
          const b = res[GMAPS_BATCH_STATE_KEY];
          if (b && b.active && Array.isArray(b.items) && b.items.length > 0) {
            batchActive = true;
            const curr = b.items[b.currentIndex || 0];
            this.updateQueueStatus({
              active: true,
              currentIndex: b.currentIndex || 0,
              total: b.items.length,
              currentLabel: curr ? `${curr.keyword} · ${curr.city}` : ""
            });
          }
          renderQueue();
        }
      );
      if (keywordInput) {
        keywordInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && (!keywordDropdown || keywordDropdown.classList.contains("hidden"))) {
            e.preventDefault();
            if (cityInput && !cityInput.value.trim()) {
              cityInput.focus();
            } else if (searchBtn) {
              searchBtn.click();
            }
          }
        });
      }
      if (cityInput) {
        cityInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && (!cityDropdown || cityDropdown.classList.contains("hidden"))) {
            e.preventDefault();
            if (searchBtn) {
              searchBtn.click();
            }
          }
        });
      }
      if (queueAddBtn) {
        queueAddBtn.addEventListener("click", () => {
          const kw = (keywordInput ? keywordInput.value : "").trim();
          const city = (cityInput ? cityInput.value : "").trim();
          if (!kw && !city) {
            showToast(toastContainer, getI18nString("gmapsFillBoth"), "warning");
            return;
          }
          if (!kw) {
            showToast(toastContainer, getI18nString("gmapsFillIndustry"), "warning");
            return;
          }
          if (!city) {
            showToast(toastContainer, getI18nString("gmapsFillCity"), "warning");
            return;
          }
          const prevLen = queueItems.length;
          queueItems = buildGmapsQueueItems(kw, city, queueItems);
          const added = queueItems.length - prevLen;
          chrome.storage.local.set({ [GMAPS_QUEUE_STORAGE_KEY]: queueItems }, () => {
            renderQueue();
            if (added === 0) {
              showToast(toastContainer, getI18nString("gmapsQueueAllDuplicates") || "Already in queue", "info");
            } else {
              const msg = (getI18nString("gmapsQueueAdded") || "Added {count} search(es) to queue").replace(
                "{count}",
                String(added)
              );
              showToast(toastContainer, msg, "success");
            }
          });
        });
      }
      if (queueStopBtn) {
        queueStopBtn.addEventListener("click", () => {
          batchActive = false;
          this.updateQueueStatus({ active: false });
          renderQueue();
          if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
            const p = chrome.runtime.sendMessage({ action: "stopGmapsQueue" });
            if (p && typeof p.catch === "function") p.catch(() => {
            });
          }
          showToast(
            toastContainer,
            getI18nString("gmapsQueueStopped") || "Batch stopped — queued cities kept",
            "info"
          );
        });
      }
      if (queueClearBtn) {
        queueClearBtn.addEventListener("click", () => {
          queueItems = [];
          batchActive = false;
          this.updateQueueStatus({ active: false });
          chrome.storage.local.set({ [GMAPS_QUEUE_STORAGE_KEY]: [] }, renderQueue);
          if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
            const p = chrome.runtime.sendMessage({ action: "stopGmapsQueue" });
            if (p && typeof p.catch === "function") p.catch(() => {
            });
          }
        });
      }
      if (queueRunBtn) {
        queueRunBtn.addEventListener("click", () => {
          if (queueItems.length === 0) {
            const kw = (keywordInput ? keywordInput.value : "").trim();
            const city = (cityInput ? cityInput.value : "").trim();
            if (kw && city) {
              queueItems = buildGmapsQueueItems(kw, city, []);
            }
          }
          if (queueItems.length === 0) {
            showToast(toastContainer, getI18nString("gmapsQueueEmpty"), "warning");
            return;
          }
          batchActive = true;
          chrome.storage.local.set({ [GMAPS_QUEUE_STORAGE_KEY]: queueItems }, () => {
            renderQueue();
            if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
              chrome.runtime.sendMessage({
                action: "startGmapsQueue",
                items: queueItems,
                perCityLimit: getLimit ? getLimit() : 50,
                settings: getSettings ? getSettings() : {}
              });
            }
            const msg = (getI18nString("gmapsQueueStarted") || "Batch queue started ({count} searches)").replace(
              "{count}",
              String(queueItems.length)
            );
            showToast(toastContainer, msg, "success");
            if (onSearchComplete) onSearchComplete();
          });
        });
      }
      if (searchBtn) {
        searchBtn.addEventListener("click", () => {
          const kwRaw = (keywordInput ? keywordInput.value : "").trim();
          const cityRaw = (cityInput ? cityInput.value : "").trim();
          const kwTokens = parseCommaTokens(kwRaw);
          const cityTokens = parseCommaTokens(cityRaw);
          const kw = kwTokens[0] || kwRaw;
          const city = cityTokens[0] || cityRaw;
          if (!kw && !city) {
            showToast(toastContainer, getI18nString("gmapsFillBoth"), "warning");
            if (keywordInput) keywordInput.focus();
            return;
          }
          if (!kw) {
            showToast(toastContainer, getI18nString("gmapsFillIndustry"), "warning");
            if (keywordInput) keywordInput.focus();
            return;
          }
          if (!city) {
            showToast(toastContainer, getI18nString("gmapsFillCity"), "warning");
            if (cityInput) cityInput.focus();
            return;
          }
          if (kwTokens.length > 1 || cityTokens.length > 1) {
            showToast(
              toastContainer,
              getI18nString("gmapsMultiCitySearchHint") || "Opening first match — use + Queue to run all combinations",
              "info"
            );
          }
          chrome.storage.local.set({ lastGmapsKw: kw, lastGmapsCity: city }, () => {
            const searchUrl = buildGoogleMapsSearchUrl(kw, city);
            chrome.tabs.create({ url: searchUrl });
            if (onSearchComplete) onSearchComplete();
          });
        });
      }
    }
  };

  // src/popup/onboarding.js
  var PopupOnboarding = {
    checkAndShow() {
      chrome.storage.local.get(["onboardingDone"], (res) => {
        if (res.onboardingDone) return;
        this.show(300);
      });
    },
    show(delayMs = 0) {
      chrome.storage.local.get(["uiLang"], (res) => {
        const browserCode = typeof navigator !== "undefined" && navigator.language && navigator.language.slice(0, 2).toLowerCase() || "en";
        const lang = res.uiLang || (["de", "fr", "ar", "en"].includes(browserCode) ? browserCode : "en");
        const strings = AutoAzubiI18n[lang] || AutoAzubiI18n.en || {};
        const getStr = (key, fallback) => strings[key] || fallback || key;
        const steps = [
          {
            tabId: "tab-jobs",
            target: "#navigation-btns",
            title: getStr("onboardingStep1Title", "Step 1 — Open a Portal"),
            desc: getStr(
              "onboardingStep1Desc",
              "Click any portal button to navigate to a job search site. Search for Ausbildung listings first."
            ),
            position: "bottom"
          },
          {
            tabId: "tab-jobs",
            target: ".limit-pill",
            title: getStr("onboardingStep2Title", "Step 2 — Set Your Limit"),
            desc: getStr(
              "onboardingStep2Desc",
              "Choose how many leads to extract. Click MAX to extract all available offers."
            ),
            position: "bottom"
          },
          {
            tabId: "tab-jobs",
            target: "#start-btn",
            title: getStr("onboardingStep3Title", "Step 3 — Start Extraction"),
            desc: getStr(
              "onboardingStep3Desc",
              "Hit Start and the extension will automatically extract company details, emails, and contact info."
            ),
            position: "top"
          },
          {
            tabId: "tab-jobs",
            target: "#tab-gmaps",
            title: getStr("onboardingStep4Title", "Step 4 — Maps & Multi-City Queue"),
            desc: getStr(
              "onboardingStep4Desc",
              "Switch to Google Maps anytime to queue industries across multiple cities and extract business leads automatically."
            ),
            position: "bottom"
          }
        ];
        document.getElementById("onboarding-overlay")?.remove();
        document.getElementById("onboarding-tooltip")?.remove();
        const previouslyFocused = document.activeElement;
        let currentStep = 0;
        const overlay = document.createElement("div");
        overlay.id = "onboarding-overlay";
        overlay.className = "onboarding-overlay";
        document.body.appendChild(overlay);
        const tooltip = document.createElement("div");
        tooltip.id = "onboarding-tooltip";
        tooltip.className = "onboarding-tooltip";
        tooltip.setAttribute("role", "dialog");
        tooltip.setAttribute("aria-modal", "true");
        document.body.appendChild(tooltip);
        function handleKeyDown(e) {
          if (e.key === "Escape") {
            e.preventDefault();
            finishOnboarding();
          }
        }
        document.addEventListener("keydown", handleKeyDown);
        function finishOnboarding() {
          document.removeEventListener("keydown", handleKeyDown);
          document.querySelectorAll(".onboarding-highlight").forEach((el) => el.classList.remove("onboarding-highlight"));
          overlay.remove();
          tooltip.remove();
          chrome.storage.local.set({ onboardingDone: true });
          if (previouslyFocused && typeof previouslyFocused.focus === "function") {
            previouslyFocused.focus();
          }
        }
        function renderStep(idx) {
          const step = steps[idx];
          if (step.tabId) {
            document.getElementById(step.tabId)?.click();
          }
          const targetEl = document.querySelector(step.target);
          if (!targetEl) {
            finishOnboarding();
            return;
          }
          document.querySelectorAll(".onboarding-highlight").forEach((el) => el.classList.remove("onboarding-highlight"));
          targetEl.classList.add("onboarding-highlight");
          const isLast = idx === steps.length - 1;
          const indicator = document.createElement("div");
          indicator.className = "onboarding-step-indicator";
          indicator.textContent = `${idx + 1} / ${steps.length}`;
          const titleEl = document.createElement("h3");
          titleEl.className = "onboarding-title";
          titleEl.textContent = step.title;
          const descEl = document.createElement("p");
          descEl.className = "onboarding-desc";
          descEl.textContent = step.desc;
          const actionsDiv = document.createElement("div");
          actionsDiv.className = "onboarding-actions";
          const skipBtn = document.createElement("button");
          skipBtn.type = "button";
          skipBtn.className = "onboarding-skip";
          skipBtn.id = "onboarding-skip";
          skipBtn.textContent = getStr("onboardingSkip", "Skip");
          const nextBtn = document.createElement("button");
          nextBtn.type = "button";
          nextBtn.className = "onboarding-next";
          nextBtn.id = "onboarding-next";
          nextBtn.textContent = isLast ? getStr("onboardingGotIt", "Got it!") : getStr("onboardingNext", "Next →");
          actionsDiv.append(skipBtn, nextBtn);
          tooltip.replaceChildren(indicator, titleEl, descEl, actionsDiv);
          targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
          requestAnimationFrame(() => {
            const rect = targetEl.getBoundingClientRect();
            const tooltipH = tooltip.offsetHeight;
            const tooltipW = tooltip.offsetWidth;
            const popupW = document.documentElement.clientWidth;
            const popupH = document.documentElement.clientHeight;
            let top;
            if (step.position === "bottom") {
              top = rect.bottom + 10;
              if (top + tooltipH > popupH - 10) {
                top = rect.top - tooltipH - 10;
              }
            } else {
              top = rect.top - tooltipH - 10;
              if (top < 10) {
                top = rect.bottom + 10;
              }
            }
            top = Math.max(10, Math.min(top, popupH - tooltipH - 10));
            const left = Math.max(10, Math.min((popupW - tooltipW) / 2, popupW - tooltipW - 10));
            tooltip.style.top = top + "px";
            tooltip.style.left = left + "px";
            nextBtn.focus();
          });
          skipBtn.onclick = finishOnboarding;
          nextBtn.onclick = () => {
            currentStep++;
            if (currentStep >= steps.length) {
              finishOnboarding();
            } else {
              renderStep(currentStep);
            }
          };
        }
        if (delayMs > 0) setTimeout(() => renderStep(0), delayMs);
        else renderStep(0);
      });
    }
  };

  // src/popup/banners.js
  function insertGlobalBanner(banner) {
    const tabsNav = document.querySelector(".tabs");
    if (tabsNav && tabsNav.parentNode) {
      tabsNav.parentNode.insertBefore(banner, tabsNav.nextSibling);
      return;
    }
    const controls = document.querySelector(".controls");
    if (controls && controls.parentNode) {
      controls.parentNode.insertBefore(banner, controls);
    }
  }
  function showResumeBanner({ leadCount, portalName = "", strings = {} }) {
    const existing = document.getElementById("resume-banner");
    if (existing) existing.remove();
    const banner = document.createElement("div");
    banner.id = "resume-banner";
    banner.className = "resume-banner";
    banner.setAttribute("role", "status");
    const rawDesc = strings["resumeBannerDesc"] || "{count} leads saved. Navigate to portal and hit Start to resume.";
    const descText = portalName ? `${portalName}: ${rawDesc.replace("{count}", leadCount)}` : rawDesc.replace("{count}", leadCount);
    const dismissLabel = strings["dismissBtn"] || "Dismiss";
    const iconDiv = document.createElement("div");
    iconDiv.className = "resume-banner-icon";
    iconDiv.appendChild(
      createSvgIcon({
        width: 18,
        height: 18,
        children: [
          ["circle", { cx: 12, cy: 12, r: 10 }],
          ["polyline", { points: "12 6 12 12 16 14" }]
        ]
      })
    );
    const textDiv = document.createElement("div");
    textDiv.className = "resume-banner-text";
    const titleEl = document.createElement("strong");
    titleEl.className = "resume-banner-title-el";
    titleEl.textContent = strings["resumeBannerTitle"] || "Previous Session Interrupted";
    const descEl = document.createElement("span");
    descEl.className = "resume-banner-desc-el";
    descEl.textContent = descText;
    textDiv.append(titleEl, descEl);
    const dismissBtn = document.createElement("button");
    dismissBtn.type = "button";
    dismissBtn.className = "resume-banner-dismiss";
    dismissBtn.id = "resume-banner-dismiss";
    dismissBtn.title = dismissLabel;
    dismissBtn.setAttribute("aria-label", dismissLabel);
    dismissBtn.appendChild(
      createSvgIcon({
        width: 14,
        height: 14,
        children: [
          ["line", { x1: 18, y1: 6, x2: 6, y2: 18 }],
          ["line", { x1: 6, y1: 6, x2: 18, y2: 18 }]
        ]
      })
    );
    banner.append(iconDiv, textDiv, dismissBtn);
    insertGlobalBanner(banner);
    dismissBtn.addEventListener("click", () => {
      banner.remove();
    });
  }
  function showConflictBanner({ otherTabId, portalName = "", strings = {}, updateUI, toastContainer }) {
    const existing = document.getElementById("conflict-banner");
    if (existing) existing.remove();
    const banner = document.createElement("div");
    banner.id = "conflict-banner";
    banner.className = "resume-banner conflict-banner";
    banner.setAttribute("role", "alert");
    const portal = portalName || strings["unknownPortal"] || "another tab";
    const descText = (strings["conflictBannerDesc"] || "Extraction is active on {portal}. Switch to that tab or stop it to begin here.").replace("{portal}", portal);
    const dismissLabel = strings["dismissBtn"] || "Dismiss";
    const iconDiv = document.createElement("div");
    iconDiv.className = "resume-banner-icon";
    iconDiv.appendChild(
      createSvgIcon({
        width: 18,
        height: 18,
        children: [
          ["path", { d: "M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" }],
          ["line", { x1: 12, y1: 9, x2: 12, y2: 13 }],
          ["line", { x1: 12, y1: 17, x2: 12.01, y2: 17 }]
        ]
      })
    );
    const textDiv = document.createElement("div");
    textDiv.className = "resume-banner-text";
    const titleEl = document.createElement("strong");
    titleEl.className = "conflict-banner-title-el";
    titleEl.textContent = strings["conflictBannerTitle"] || "Extraction in Progress";
    const descEl = document.createElement("span");
    descEl.className = "conflict-banner-desc-el";
    descEl.textContent = descText;
    const actionsDiv = document.createElement("div");
    actionsDiv.className = "conflict-banner-actions";
    const switchBtn = document.createElement("button");
    switchBtn.type = "button";
    switchBtn.className = "conflict-btn-switch";
    switchBtn.id = "conflict-switch-btn";
    switchBtn.appendChild(
      createSvgIcon({
        width: 12,
        height: 12,
        children: [
          ["path", { d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" }],
          ["polyline", { points: "15 3 21 3 21 9" }],
          ["line", { x1: 10, y1: 14, x2: 21, y2: 3 }]
        ]
      })
    );
    const switchLabel = document.createElement("span");
    switchLabel.className = "conflict-switch-label-el";
    switchLabel.textContent = strings["conflictSwitchBtn"] || "Switch to Tab";
    switchBtn.appendChild(switchLabel);
    const stopBtn = document.createElement("button");
    stopBtn.type = "button";
    stopBtn.className = "conflict-btn-stop";
    stopBtn.id = "conflict-stop-btn";
    stopBtn.appendChild(
      createSvgIcon({
        width: 12,
        height: 12,
        children: [["rect", { x: 3, y: 3, width: 18, height: 18, rx: 2, ry: 2 }]]
      })
    );
    const stopLabel = document.createElement("span");
    stopLabel.className = "conflict-stop-label-el";
    stopLabel.textContent = strings["conflictStopBtn"] || "Stop Session";
    stopBtn.appendChild(stopLabel);
    actionsDiv.append(switchBtn, stopBtn);
    textDiv.append(titleEl, descEl, actionsDiv);
    const dismissBtn = document.createElement("button");
    dismissBtn.type = "button";
    dismissBtn.className = "resume-banner-dismiss";
    dismissBtn.id = "conflict-banner-dismiss";
    dismissBtn.title = dismissLabel;
    dismissBtn.setAttribute("aria-label", dismissLabel);
    dismissBtn.appendChild(
      createSvgIcon({
        width: 14,
        height: 14,
        children: [
          ["line", { x1: 18, y1: 6, x2: 6, y2: 18 }],
          ["line", { x1: 6, y1: 6, x2: 18, y2: 18 }]
        ]
      })
    );
    banner.append(iconDiv, textDiv, dismissBtn);
    insertGlobalBanner(banner);
    dismissBtn.addEventListener("click", () => {
      banner.remove();
    });
    document.getElementById("conflict-switch-btn")?.addEventListener("click", () => {
      if (otherTabId && typeof chrome !== "undefined" && chrome.tabs) {
        chrome.tabs.update(otherTabId, { active: true }, () => {
          window.close();
        });
      }
    });
    document.getElementById("conflict-stop-btn")?.addEventListener("click", () => {
      const finishStop = () => {
        chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null }, () => {
          banner.remove();
          updateUI("idle");
          showToast(toastContainer, strings["toastFinished"] || "Session stopped", "success");
        });
      };
      if (otherTabId && typeof chrome !== "undefined" && chrome.tabs) {
        chrome.tabs.sendMessage(otherTabId, { action: "stop" }, () => {
          finishStop();
        });
      } else {
        finishStop();
      }
    });
  }

  // src/popup/preview.js
  var PREVIEW_MAX_ROWS = 50;
  function truncate(str, max) {
    return str.length > max ? str.slice(0, max - 1) + "…" : str;
  }
  function leadIdentityKey(row) {
    if (!row) return "";
    return `${String(row.email || "").trim().toLowerCase()}|${String(row.company || "").trim().toLowerCase()}|${row.extractedAt || ""}`;
  }
  function filterPreviewLeads(data, { portal = "all", query = "" } = {}) {
    const list = Array.isArray(data) ? data : [];
    const q = (query || "").trim().toLowerCase();
    return list.filter((row) => {
      if (!row) return false;
      if (portal && portal !== "all" && row.source !== portal) return false;
      if (!q) return true;
      const haystack = [row.company, row.jobTitle, row.email, row.address, row.contact, row.source].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(q);
    });
  }
  function createPreviewController({
    previewSection,
    previewCount,
    previewTbody,
    previewEmpty,
    previewTableWrap,
    previewFooterNote,
    previewToolbar,
    previewSearch,
    previewPortalPills,
    previewClearFilteredBtn,
    sendMessageToTab,
    getStrings,
    onDeleteLead,
    onClearFiltered,
    onFilterChange
  }) {
    let lastPreviewUpdate = 0;
    let previewThrottleTimer = null;
    let rawData = [];
    let activePortal = "all";
    let searchQuery = "";
    let expandedLeadKey = null;
    function renderPortalPills() {
      if (!previewPortalPills) return;
      const counts = /* @__PURE__ */ new Map();
      for (const row of rawData) {
        if (!row) continue;
        const src = row.source || "Unknown";
        counts.set(src, (counts.get(src) || 0) + 1);
      }
      if (activePortal !== "all" && !counts.has(activePortal)) {
        activePortal = "all";
      }
      const strings = getStrings && getStrings() || {};
      const allLabel = strings.previewAllFilter || "All";
      const pills = [
        { key: "all", label: `${allLabel} (${rawData.length})` },
        ...Array.from(counts.entries()).map(([portal, count]) => ({
          key: portal,
          label: `${portal} (${count})`
        }))
      ];
      const frag = document.createDocumentFragment();
      for (const pill of pills) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `preview-portal-pill${activePortal === pill.key ? " active" : ""}`;
        btn.textContent = pill.label;
        btn.addEventListener("click", () => {
          activePortal = pill.key;
          renderPreviewTable(rawData);
        });
        frag.appendChild(btn);
      }
      previewPortalPills.replaceChildren(frag);
    }
    function createDetailRow(row, strings = {}) {
      const trDetail = document.createElement("tr");
      trDetail.className = "preview-detail-row";
      const td = document.createElement("td");
      td.colSpan = 4;
      const grid = document.createElement("div");
      grid.className = "preview-detail-grid";
      const addField = (label, val) => {
        if (!val) return;
        const line = document.createElement("div");
        const b = document.createElement("strong");
        b.textContent = `${label}: `;
        line.append(b, document.createTextNode(val));
        grid.appendChild(line);
      };
      addField(strings.detailRole || "Role", row.jobTitle);
      addField(strings.detailAddress || "Address", row.address);
      addField(strings.detailContact || "Contact", row.contact);
      addField(strings.detailPhone || "Phone", row.phone);
      addField(strings.detailPortal || "Portal", row.source);
      const web = row.website || row.link;
      if (web && /^https?:\/\//i.test(web)) {
        const line = document.createElement("div");
        const b = document.createElement("strong");
        b.textContent = `${strings.detailWebsite || "Website"}: `;
        const a = document.createElement("a");
        a.href = web;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = truncate(web, 46);
        line.append(b, a);
        grid.appendChild(line);
      }
      td.appendChild(grid);
      trDetail.appendChild(td);
      return trDetail;
    }
    function renderPreviewTable(data) {
      if (!previewTbody || !previewCount || !previewEmpty || !previewTableWrap) return;
      rawData = Array.isArray(data) ? data : [];
      const filtered = filterPreviewLeads(rawData, { portal: activePortal, query: searchQuery });
      const isFiltering = activePortal !== "all" || Boolean(searchQuery.trim());
      previewCount.textContent = isFiltering ? `${filtered.length}/${rawData.length}` : String(rawData.length);
      if (previewToolbar) {
        previewToolbar.classList.toggle("hidden", rawData.length === 0);
      }
      if (previewClearFilteredBtn) {
        previewClearFilteredBtn.classList.toggle("hidden", filtered.length === 0);
      }
      renderPortalPills();
      if (onFilterChange) {
        onFilterChange({ total: rawData.length, filtered: filtered.length, isFiltering });
      }
      if (rawData.length === 0 || filtered.length === 0) {
        const strings2 = getStrings && getStrings() || {};
        const emptyTitle = previewEmpty.querySelector(".empty-state-title");
        if (emptyTitle) {
          emptyTitle.textContent = rawData.length > 0 ? strings2.previewNoMatches || "No leads match the active filter" : strings2.previewEmpty || "No data extracted yet";
        }
        previewEmpty.classList.remove("hidden");
        previewTableWrap.classList.add("hidden");
        previewTbody.replaceChildren();
        if (previewFooterNote) previewFooterNote.classList.add("hidden");
        return;
      }
      previewEmpty.classList.add("hidden");
      previewTableWrap.classList.remove("hidden");
      if (previewSection && !previewSection.open) {
        return;
      }
      const strings = getStrings && getStrings() || {};
      const recent = filtered.slice(-PREVIEW_MAX_ROWS).reverse();
      const fragment = document.createDocumentFragment();
      recent.forEach((row, i) => {
        const key = leadIdentityKey(row);
        const isExpanded = expandedLeadKey === key;
        const tr = document.createElement("tr");
        tr.className = `preview-row${isExpanded ? " expanded" : ""}`;
        tr.tabIndex = 0;
        tr.setAttribute("role", "button");
        tr.setAttribute("aria-expanded", String(isExpanded));
        const tdNum = document.createElement("td");
        tdNum.textContent = String(filtered.length - i);
        const tdCompany = document.createElement("td");
        tdCompany.title = [row.company, row.jobTitle].filter(Boolean).join(" — ");
        const chevronSpan = document.createElement("span");
        chevronSpan.className = "preview-row-chevron";
        chevronSpan.setAttribute("aria-hidden", "true");
        chevronSpan.textContent = "▸";
        const companyNameSpan = document.createElement("span");
        companyNameSpan.textContent = truncate(row.company || "—", 19);
        tdCompany.append(chevronSpan, companyNameSpan);
        if (row.jobTitle) {
          const sub = document.createElement("span");
          sub.className = "preview-job-sub";
          sub.textContent = truncate(row.jobTitle, 24);
          tdCompany.appendChild(sub);
        }
        const tdEmail = document.createElement("td");
        tdEmail.textContent = truncate(row.email || "—", 22);
        tdEmail.title = row.email || "";
        const tdAction = document.createElement("td");
        tdAction.className = "preview-col-action";
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "preview-delete-btn";
        delBtn.textContent = "×";
        delBtn.title = strings.previewRemoveLead || "Remove lead";
        delBtn.setAttribute("aria-label", `${strings.previewRemoveLead || "Remove"} ${row.company || row.email || "lead"}`);
        delBtn.addEventListener("click", (e) => {
          if (e && typeof e.stopPropagation === "function") e.stopPropagation();
          if (onDeleteLead) onDeleteLead(row);
        });
        tdAction.appendChild(delBtn);
        const toggleRow = () => {
          expandedLeadKey = expandedLeadKey === key ? null : key;
          renderPreviewTable(rawData);
        };
        tr.addEventListener("click", toggleRow);
        tr.addEventListener("keydown", (e) => {
          if (e && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            toggleRow();
          }
        });
        tr.append(tdNum, tdCompany, tdEmail, tdAction);
        fragment.appendChild(tr);
        if (isExpanded) {
          fragment.appendChild(createDetailRow(row, strings));
        }
      });
      previewTbody.replaceChildren(fragment);
      if (previewFooterNote) {
        if (isFiltering) {
          const tpl = strings.previewFilteredHint || "Showing {shown} matching leads ({total} total)";
          previewFooterNote.textContent = tpl.replace("{shown}", String(filtered.length)).replace("{total}", String(rawData.length));
          previewFooterNote.classList.remove("hidden");
        } else if (filtered.length > PREVIEW_MAX_ROWS) {
          const tpl = strings.previewFooterHint || "Showing recent {count} of {total} leads • Full dataset in Excel";
          previewFooterNote.textContent = tpl.replace("{count}", String(PREVIEW_MAX_ROWS)).replace("{total}", String(filtered.length));
          previewFooterNote.classList.remove("hidden");
        } else {
          previewFooterNote.classList.add("hidden");
        }
      }
    }
    function updatePreviewFromStorage(force = false) {
      const now = Date.now();
      if (!force && now - lastPreviewUpdate < 1e3) {
        if (!previewThrottleTimer) {
          previewThrottleTimer = setTimeout(() => {
            previewThrottleTimer = null;
            updatePreviewFromStorage(false);
          }, 1e3 - (now - lastPreviewUpdate));
        }
        return;
      }
      lastPreviewUpdate = now;
      if (previewThrottleTimer) {
        clearTimeout(previewThrottleTimer);
        previewThrottleTimer = null;
      }
      sendMessageToTab({ action: "getData" }, (response) => {
        if (response && response.data) {
          renderPreviewTable(response.data);
        } else {
          chrome.storage.local.get(["scrapedData"], (res) => {
            if (res.scrapedData) renderPreviewTable(res.scrapedData);
            else renderPreviewTable([]);
          });
        }
      });
    }
    if (previewSearch) {
      previewSearch.addEventListener("input", (e) => {
        searchQuery = (e && e.target ? e.target.value : previewSearch.value) || "";
        renderPreviewTable(rawData);
      });
    }
    if (previewClearFilteredBtn) {
      previewClearFilteredBtn.addEventListener("click", () => {
        if (onClearFiltered) {
          onClearFiltered({ portal: activePortal, query: searchQuery });
        }
      });
    }
    if (previewSection) {
      previewSection.addEventListener("toggle", () => {
        if (previewSection.open) {
          updatePreviewFromStorage(true);
        }
      });
    }
    return {
      updatePreviewFromStorage,
      renderPreviewTable,
      getFilteredData: (data = rawData) => filterPreviewLeads(data, { portal: activePortal, query: searchQuery }),
      getActiveFilter: () => ({ portal: activePortal, query: searchQuery })
    };
  }

  // src/popup/state.js
  var POPUP_STORAGE_KEYS = [
    "notifyCaptcha",
    "notifyFinish",
    "autoExport",
    "deepEmailLookup",
    "scrapedData",
    "isScraping",
    "isPaused",
    "activeTabId",
    "targetLimit",
    "scrapeStartTime",
    "finalElapsed",
    "finalSpeed",
    "lastDisplayCount",
    "activePortal"
  ];
  var PORTAL_SESSION_KEYS = [
    "arbeitsagenturScrapingSession",
    "ausbildungScrapingSession",
    "aubiplusScrapingSession",
    "azubiScrapingSession",
    "gmapsScrapingSession"
  ];
  function matchesDomain(hostname, domain) {
    return hostname === domain || hostname.endsWith("." + domain);
  }
  function detectPortalFromUrl(url) {
    if (!url || typeof url !== "string") return null;
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) return null;
      const host = parsed.hostname.toLowerCase();
      const path = parsed.pathname || "/";
      if (matchesDomain(host, "arbeitsagentur.de")) {
        return { id: "arbeitsagentur-btn", label: "Arbeitsagentur", script: "dist/arbeitsagentur_script.js" };
      }
      if (matchesDomain(host, "ausbildung.de")) {
        return { id: "ausbildung-btn", label: "Ausbildung.de", script: "dist/ausbildung_script.js" };
      }
      if (matchesDomain(host, "aubi-plus.de")) {
        return { id: "aubiplus-btn", label: "Aubi-Plus.de", script: "dist/aubiplus_script.js" };
      }
      if (matchesDomain(host, "azubi.de")) {
        return { id: "azubi-btn", label: "Azubi.de", script: "dist/azubi_script.js" };
      }
      if (matchesDomain(host, "dasoertliche.de") || host === "maps.google.com" || host === "maps.google.de" || (matchesDomain(host, "google.com") || matchesDomain(host, "google.de")) && path.startsWith("/maps")) {
        return { id: null, label: "Google Maps", script: "dist/gmaps_script.js" };
      }
    } catch {
      return null;
    }
    return null;
  }
  function isUrlValid(url) {
    return Boolean(detectPortalFromUrl(url));
  }
  function resolveDeepEmailSetting(storedPref, hasPermission) {
    return Boolean(hasPermission && storedPref !== false);
  }
  function resolveRestoredCount(lastDisplayCount, scrapedData) {
    if (lastDisplayCount !== void 0 && lastDisplayCount !== null) {
      return lastDisplayCount;
    }
    return Array.isArray(scrapedData) ? scrapedData.length : 0;
  }
  function computeProgressPercent(currentCount, rawLimit) {
    const current = parseInt(currentCount, 10) || 0;
    const parsedLimit = parseInt(rawLimit, 10);
    const target = parsedLimit > 0 ? parsedLimit : 1;
    return Math.min(Math.max(current / target * 100, 0), 100);
  }
  function clampLimitWithTotal(currentLimitRaw, totalRaw) {
    const current = parseInt(currentLimitRaw, 10) || 50;
    const total = parseInt(totalRaw, 10);
    return total > 0 ? Math.min(current, total) : current;
  }
  function resolveStartupState(result, currentTab, currentPortalLabel) {
    if (!result || !result.isScraping) {
      return {
        mode: result && result.scrapedData && result.scrapedData.length > 0 ? "finished" : "idle"
      };
    }
    const isDifferentTab = Boolean(
      result.activeTabId && currentTab && currentTab.id && result.activeTabId !== currentTab.id
    );
    const isSamePortal = !result.activePortal || !currentPortalLabel || result.activePortal === currentPortalLabel;
    if (isDifferentTab) {
      return {
        mode: "check_other_tab",
        otherTabId: result.activeTabId,
        activePortal: result.activePortal
      };
    }
    if (isSamePortal) {
      return { mode: "query_active_tab" };
    }
    return {
      mode: "conflict",
      otherTabId: result.activeTabId,
      activePortal: result.activePortal
    };
  }

  // src/popup/main.js
  async function bindPopup() {
    const i18n = AutoAzubiI18n;
    const mainView = document.getElementById("main-view");
    const gmapsView = document.getElementById("gmaps-view");
    const tabJobs = document.getElementById("tab-jobs");
    const tabGmaps = document.getElementById("tab-gmaps");
    const tabHistory = document.getElementById("tab-history");
    const historyView = document.getElementById("history-view");
    const historyList = document.getElementById("history-list");
    const historyEmpty = document.getElementById("history-empty");
    const clearHistoryBtn = document.getElementById("clear-history-btn");
    const tabNav = document.querySelector('[role="tablist"]');
    const startBtn = document.getElementById("start-btn");
    const stopBtn = document.getElementById("stop-btn");
    const pauseBtn = document.getElementById("pause-btn");
    const resumeBtn = document.getElementById("resume-btn");
    const resetBtn = document.getElementById("reset-btn");
    const arbeitsagenturBtn = document.getElementById("arbeitsagentur-btn");
    const ausbildungBtn = document.getElementById("ausbildung-btn");
    const aubiplusBtn = document.getElementById("aubiplus-btn");
    const azubiBtn = document.getElementById("azubi-btn");
    const downloadExcelBtn = document.getElementById("download-excel-btn");
    const copyEmailsBtn = document.getElementById("copy-emails-btn");
    const statusText = document.getElementById("status-text");
    const countDisplay = document.getElementById("scraped-count");
    const totalDisplay = document.getElementById("total-found");
    const limitInput = document.getElementById("fetch-limit");
    const progressRing = document.getElementById("progress-ring-fill");
    const progressContainer = document.getElementById("progress-container");
    const activityLog = document.getElementById("activity-log");
    const statusCard = document.getElementById("status-card");
    const pulseDot = document.getElementById("pulse-dot");
    const activeSiteBadge = document.getElementById("active-site-badge");
    const ringIdleState = document.getElementById("ring-idle-state");
    const counterLabel = countDisplay?.parentElement?.querySelector(".counter-label");
    const maxBtn = document.getElementById("limit-max-btn");
    const metricsRow = document.getElementById("metrics-row");
    const toastContainer = document.getElementById("toast-container");
    const gmapsKeyword = document.getElementById("gmaps-keyword");
    const gmapsCity = document.getElementById("gmaps-city");
    const gmapsSearchBtn = document.getElementById("gmaps-search-btn");
    const gmapsLimitInput = document.getElementById("gmaps-limit-input");
    const replayOnboardingBtn = document.getElementById("replay-onboarding-btn");
    const notifyCaptchaCheckbox = document.getElementById("notify-captcha");
    const notifyFinishCheckbox = document.getElementById("notify-finish");
    const autoExportCheckbox = document.getElementById("auto-export");
    const deepEmailLookupCheckbox = document.getElementById("deep-email-lookup");
    const gmapsDeepLookupCheckbox = document.getElementById("gmaps-deep-lookup");
    const initialBtns = document.getElementById("initial-btns");
    const ongoingBtns = document.getElementById("ongoing-btns");
    const headerLangSelect = document.getElementById("header-lang-select");
    const settingsLangDropdown = document.getElementById("settings-lang");
    const themeToggleBtn = document.getElementById("theme-toggle");
    const iconSun = document.getElementById("theme-icon-sun");
    const iconMoon = document.getElementById("theme-icon-moon");
    const settingsThemeDropdown = document.getElementById("settings-theme");
    let tab = null;
    let uiPrefs = {};
    let activePortalLabel = "";
    let currentLang = "en";
    let currentTheme = "system";
    let lastMilestoneFired = 0;
    let xlsxLoadPromise = null;
    let lastFilteredCount = 0;
    let refreshPreviewOnLang = null;
    function updateExportButtonCounts(scopedCount = lastFilteredCount) {
      const dict = i18n[currentLang] || i18n.en || {};
      const countSuffix = scopedCount > 0 ? ` (${scopedCount})` : "";
      const excelLabelEl = downloadExcelBtn?.querySelector?.("[data-i18n='exportExcelBtn']");
      if (excelLabelEl) {
        excelLabelEl.innerText = `${dict.exportExcelBtn || "Excel"}${countSuffix}`;
      }
      const copyLabelEl = copyEmailsBtn?.querySelector?.("[data-i18n='copyEmailsBtn']");
      if (copyLabelEl) {
        copyLabelEl.innerText = `${dict.copyEmailsBtn || "Copy Emails"}${countSuffix}`;
      }
    }
    function openConfirmModal({ title, desc, onConfirm }) {
      const modal = document.getElementById("confirmModal");
      if (!modal) {
        if (onConfirm) onConfirm();
        return;
      }
      const confirmBtn = document.getElementById("modalConfirm");
      const cancelBtn = document.getElementById("modalCancel");
      const modalTitle = modal.querySelector("h3");
      const modalDesc = modal.querySelector("p");
      const previouslyFocused = document.activeElement;
      if (modalTitle && title) modalTitle.innerText = title;
      if (modalDesc && desc) modalDesc.innerText = desc;
      const closeModal = () => {
        modal.classList.remove("show");
        modal.setAttribute("aria-hidden", "true");
        document.removeEventListener("keydown", handleEsc);
        modal.removeEventListener("click", handleBackdrop);
        if (previouslyFocused && typeof previouslyFocused.focus === "function") {
          previouslyFocused.focus();
        }
      };
      const handleEsc = (e) => {
        if (e && e.key === "Escape") {
          e.preventDefault();
          closeModal();
        }
      };
      const handleBackdrop = (e) => {
        if (e && e.target === modal) {
          closeModal();
        }
      };
      modal.classList.add("show");
      modal.setAttribute("aria-hidden", "false");
      document.addEventListener("keydown", handleEsc);
      modal.addEventListener("click", handleBackdrop);
      if (cancelBtn && typeof cancelBtn.focus === "function") {
        cancelBtn.focus();
      }
      if (confirmBtn) {
        confirmBtn.onclick = () => {
          closeModal();
          if (onConfirm) onConfirm();
        };
      }
      if (cancelBtn) {
        cancelBtn.onclick = closeModal;
      }
    }
    const milestones = [10, 25, 50, 100, 200, 500, 1e3];
    function closeAllAutocomplete() {
      const kwDropdown = document.getElementById("gmaps-keyword-dropdown");
      const cityDropdown = document.getElementById("gmaps-city-dropdown");
      if (kwDropdown) kwDropdown.classList.add("hidden");
      if (cityDropdown) cityDropdown.classList.add("hidden");
    }
    const allTabs = [tabJobs, tabGmaps, tabHistory].filter(Boolean);
    const allPanels = [mainView, gmapsView, historyView].filter(Boolean);
    function renderHistoryView() {
      PopupHistory.render(historyList, historyEmpty, currentLang, {
        onExportExcel: (dataset) => triggerExport(false, dataset)
      });
    }
    function switchTab(activeTab) {
      closeAllAutocomplete();
      allTabs.forEach((t) => {
        const isActive = t === activeTab;
        t.classList.toggle("active", isActive);
        t.setAttribute("aria-selected", String(isActive));
        t.tabIndex = isActive ? 0 : -1;
      });
      allPanels.forEach((p) => p.classList.remove("active-view"));
      const panelId = activeTab.getAttribute("aria-controls");
      const panel = document.getElementById(panelId);
      if (panel) panel.classList.add("active-view");
      if (activeTab === tabHistory && historyView) {
        renderHistoryView();
      }
    }
    function updateProgress(overrideCount = null) {
      const rawCount = overrideCount !== null && overrideCount !== void 0 ? overrideCount : countDisplay.innerText;
      const percent = computeProgressPercent(rawCount, limitInput.value);
      if (progressRing) {
        const circumference = 364.42;
        const offset = circumference - percent / 100 * circumference;
        progressRing.style.strokeDashoffset = offset;
      }
    }
    function fireMilestone() {
      if (countDisplay) {
        countDisplay.classList.add("milestone-pop");
        setTimeout(() => countDisplay.classList.remove("milestone-pop"), 600);
      }
      if (progressContainer) {
        progressContainer.classList.add("milestone-ring-pulse");
        setTimeout(() => progressContainer.classList.remove("milestone-ring-pulse"), 800);
      }
    }
    function animateCount(el, to) {
      if (!el) return;
      if (el._countTimer && el._targetCount === to) return;
      if (el._countTimer) {
        clearInterval(el._countTimer);
        el._countTimer = null;
      }
      el._targetCount = to;
      const from = parseInt(el.innerText) || 0;
      if (from === to) {
        el._targetCount = null;
        return;
      }
      const duration = 400;
      const steps = Math.min(Math.abs(to - from), 20);
      const stepTime = duration / steps;
      let current = from;
      const inc = (to - from) / steps;
      el._countTimer = setInterval(() => {
        current += inc;
        el.innerText = Math.round(current);
        if (inc > 0 && current >= to || inc < 0 && current <= to) {
          el.innerText = to;
          clearInterval(el._countTimer);
          el._countTimer = null;
          el._targetCount = null;
          if (el === countDisplay && to > from) {
            for (const m of milestones) {
              if (to >= m && from < m && m > lastMilestoneFired) {
                lastMilestoneFired = m;
                fireMilestone();
                break;
              }
            }
          }
        }
      }, stepTime);
    }
    function detectActivePortal(url) {
      const portalIds = ["arbeitsagentur-btn", "ausbildung-btn", "aubiplus-btn", "azubi-btn"];
      const portal = detectPortalFromUrl(url);
      const matched = portal ? portal.label : null;
      portalIds.forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) btn.classList.toggle("portal-active", Boolean(portal && portal.id === id));
      });
      if (activeSiteBadge) {
        if (matched) {
          activeSiteBadge.innerText = matched;
          activeSiteBadge.classList.remove("hidden");
        } else {
          activeSiteBadge.classList.add("hidden");
        }
      }
      return matched;
    }
    function getDefaultBrowserLanguage() {
      try {
        const browserLang = (typeof chrome !== "undefined" && chrome.i18n && typeof chrome.i18n.getUILanguage === "function" && chrome.i18n.getUILanguage() || navigator.language || navigator.userLanguage || "en").toLowerCase();
        if (browserLang.startsWith("de")) return "de";
        if (browserLang.startsWith("fr")) return "fr";
        if (browserLang.startsWith("ar")) return "ar";
        if (browserLang.startsWith("en")) return "en";
      } catch (e) {
        console.warn("Failed to detect browser language", e);
      }
      return "en";
    }
    function renderInlineBoldText(el, text) {
      const parts = String(text || "").split(/(<strong>[\s\S]*?<\/strong>)/gi);
      const nodes = [];
      for (const part of parts) {
        if (!part) continue;
        const boldMatch = part.match(/^<strong>([\s\S]*?)<\/strong>$/i);
        if (boldMatch) {
          const strong = document.createElement("strong");
          strong.textContent = boldMatch[1];
          nodes.push(strong);
        } else {
          nodes.push(document.createTextNode(part));
        }
      }
      if (typeof el.replaceChildren === "function") {
        el.replaceChildren(...nodes);
      } else {
        el.textContent = nodes.map((n) => n.textContent).join("");
      }
    }
    function applyLanguage(lang) {
      if (!lang || !i18n[lang]) {
        lang = getDefaultBrowserLanguage();
      }
      currentLang = lang;
      document.body.dir = lang === "ar" ? "rtl" : "ltr";
      document.body.dataset.lang = lang;
      document.documentElement.lang = lang;
      document.querySelectorAll("[data-i18n]").forEach((el) => {
        const key = el.getAttribute("data-i18n");
        if (i18n[lang][key]) {
          el.innerText = i18n[lang][key];
        }
      });
      document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
        const key = el.getAttribute("data-i18n-placeholder");
        if (i18n[lang][key]) {
          el.placeholder = i18n[lang][key];
        }
      });
      document.querySelectorAll("[data-i18n-html]").forEach((el) => {
        const key = el.getAttribute("data-i18n-html");
        if (i18n[lang][key]) {
          renderInlineBoldText(el, i18n[lang][key]);
        }
      });
      document.querySelectorAll("[data-i18n-title]").forEach((el) => {
        const key = el.getAttribute("data-i18n-title");
        if (i18n[lang][key]) {
          el.title = i18n[lang][key];
          if (el.hasAttribute("aria-label")) {
            el.setAttribute("aria-label", i18n[lang][key]);
          }
        }
      });
      updateExportButtonCounts(lastFilteredCount);
      if (refreshPreviewOnLang) refreshPreviewOnLang();
      if (settingsLangDropdown) settingsLangDropdown.value = lang;
      if (headerLangSelect) headerLangSelect.value = lang;
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ uiLang: lang });
      }
      const statusClass = statusText.className;
      if (statusClass.includes("status-idle")) statusText.innerText = i18n[lang]["statusIdle"];
      else if (statusClass.includes("status-running")) statusText.innerText = i18n[lang]["statusRunning"];
      else if (statusClass.includes("status-finished")) statusText.innerText = i18n[lang]["statusFinished"];
      else if (statusClass.includes("status-warning")) statusText.innerText = i18n[lang]["selectorDriftStatus"];
      else if (statusClass.includes("status-paused")) {
        const isWaitingCaptcha = Object.values(i18n).some((dict) => statusText.innerText === dict.waitingCaptcha);
        statusText.innerText = isWaitingCaptcha ? i18n[lang]["waitingCaptcha"] : i18n[lang]["statusPaused"];
      }
      if (historyView && historyView.classList.contains("active-view")) {
        renderHistoryView();
      }
    }
    function applyTheme(theme) {
      currentTheme = theme;
      let effectiveTheme = theme;
      if (theme === "system") {
        const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        effectiveTheme = prefersDark ? "dark" : "light";
      }
      if (effectiveTheme === "dark") {
        document.body.setAttribute("data-theme", "dark");
        iconMoon.classList.add("hidden");
        iconSun.classList.remove("hidden");
      } else {
        document.body.removeAttribute("data-theme");
        iconSun.classList.add("hidden");
        iconMoon.classList.remove("hidden");
      }
      if (settingsThemeDropdown) {
        settingsThemeDropdown.value = theme;
      }
      chrome.storage.local.set({ uiTheme: theme });
    }
    function setRingMode(mode) {
      if (ringIdleState) ringIdleState.style.display = mode === "idle" ? "flex" : "none";
      if (countDisplay) countDisplay.style.display = mode === "active" ? "" : "none";
      if (counterLabel) counterLabel.style.display = mode === "active" ? "" : "none";
    }
    function fireConfetti() {
      const canvas = document.getElementById("confetti-canvas");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      canvas.width = 200;
      canvas.height = 200;
      const particles = [];
      const colors = ["#6366f1", "#a78bfa", "#34d399", "#f59e0b", "#ec4899", "#3b82f6"];
      for (let i = 0; i < 40; i++) {
        particles.push({
          x: 100,
          y: 100,
          vx: (Math.random() - 0.5) * 8,
          vy: (Math.random() - 0.5) * 8 - 2,
          size: Math.random() * 4 + 2,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1,
          rotation: Math.random() * 360,
          rotSpeed: (Math.random() - 0.5) * 10
        });
      }
      let frame = 0;
      function draw() {
        ctx.clearRect(0, 0, 200, 200);
        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.15;
          p.alpha -= 0.015;
          p.rotation += p.rotSpeed;
          if (p.alpha <= 0) continue;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation * Math.PI / 180);
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
          ctx.restore();
        }
        frame++;
        if (frame < 60) requestAnimationFrame(draw);
        else ctx.clearRect(0, 0, 200, 200);
      }
      requestAnimationFrame(draw);
    }
    function updateUI(status, data) {
      if (status === "running") statusText.innerText = i18n[currentLang]["statusRunning"];
      else if (status === "paused") statusText.innerText = i18n[currentLang]["statusPaused"];
      else if (status === "finished") statusText.innerText = i18n[currentLang]["statusFinished"];
      else if (status === "error") statusText.innerText = i18n[currentLang]["toastError"] || "Error";
      else statusText.innerText = i18n[currentLang]["statusIdle"];
      statusText.className = `status-value status-${status}`;
      if (pulseDot) {
        pulseDot.classList.toggle("active", status === "running");
        pulseDot.style.background = status === "paused" ? "var(--warning)" : "var(--accent-2)";
      }
      const count = parseInt(countDisplay.innerText) || 0;
      if ((status === "idle" || status === "error") && count === 0) {
        setRingMode("idle");
      } else {
        setRingMode("active");
      }
      if (status === "running") {
        initialBtns.classList.add("hidden");
        ongoingBtns.classList.remove("hidden");
        pauseBtn.classList.remove("hidden");
        resumeBtn.classList.add("hidden");
        progressContainer.classList.add("active");
        activityLog.classList.add("active");
        statusCard.classList.add("running");
        if (metricsRow) metricsRow.classList.remove("hidden");
        PopupMetrics.startEtaTimer();
        if (Object.values(i18n).some(
          (dict) => activityLog.innerText === dict.activityReady || activityLog.innerText === dict.activityDownload || activityLog.innerText.includes(dict.activityStopped?.split(":")[0] || "Stopped early")
        )) {
          activityLog.innerText = i18n[currentLang]["activityExtracting"];
        }
      } else if (status === "paused") {
        initialBtns.classList.add("hidden");
        ongoingBtns.classList.remove("hidden");
        pauseBtn.classList.add("hidden");
        resumeBtn.classList.remove("hidden");
        progressContainer.classList.add("active");
        activityLog.classList.add("active");
        PopupMetrics.stopEtaTimer();
      } else if (status === "idle" || status === "finished" || status === "error") {
        initialBtns.classList.remove("hidden");
        ongoingBtns.classList.add("hidden");
        statusCard.classList.remove("running");
        PopupMetrics.stopEtaTimer();
        if (status === "finished") {
          progressContainer.classList.add("active");
          activityLog.classList.add("active");
          if (metricsRow) metricsRow.classList.remove("hidden");
          if (data && data.selectorDrift && count === 0) {
            statusText.innerText = i18n[currentLang]["selectorDriftStatus"] || "Check Selectors";
            statusText.className = "status-value status-warning";
            activityLog.innerText = i18n[currentLang]["activitySelectorDrift"] || "No matching listings found — site layout may have changed.";
          } else {
            activityLog.innerText = data && (data.early || data.empty) ? i18n[currentLang]["activityStopped"] : i18n[currentLang]["activityDownload"];
          }
          updateProgress();
        } else if (status === "error") {
          progressContainer.classList.remove("active");
          activityLog.classList.add("active");
          if (metricsRow) metricsRow.classList.add("hidden");
          activityLog.innerText = typeof data === "string" && data ? data : i18n[currentLang]["toastError"] || "Extraction failed";
        } else {
          progressContainer.classList.remove("active");
          activityLog.classList.remove("active");
          if (metricsRow) metricsRow.classList.add("hidden");
          if (progressRing) progressRing.style.strokeDashoffset = 364.42;
          activityLog.innerText = i18n[currentLang]["activityReady"];
          PopupMetrics.resetDisplay();
        }
      }
      if (downloadExcelBtn) downloadExcelBtn.disabled = count === 0;
      if (copyEmailsBtn) copyEmailsBtn.disabled = count === 0;
    }
    function getSettings() {
      return {
        notifyCaptcha: notifyCaptchaCheckbox.checked,
        notifyFinish: notifyFinishCheckbox.checked,
        autoExport: autoExportCheckbox ? autoExportCheckbox.checked : false,
        deepEmailLookup: Boolean(deepEmailLookupCheckbox?.checked || gmapsDeepLookupCheckbox?.checked)
      };
    }
    async function sendMessageToTab(message, callback, retryCount = 0) {
      const [currTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!currTab || !currTab.id || !isUrlValid(currTab.url)) {
        console.warn("Cannot send message: No active compatible tab found.");
        if (callback) callback(null);
        return;
      }
      if (currTab.status === "loading" && retryCount < 3) {
        console.log("Tab is loading, retrying in 1s...");
        if (retryCount === 0 && activityLog) {
          activityLog.innerText = "Connecting to page...";
          activityLog.classList.add("active");
        }
        setTimeout(() => sendMessageToTab(message, callback, retryCount + 1), 1e3);
        return;
      }
      chrome.tabs.sendMessage(currTab.id, message, async (response) => {
        if (chrome.runtime.lastError) {
          const errorMsg = chrome.runtime.lastError.message;
          console.warn("Message error:", errorMsg);
          if (retryCount < 3 && (errorMsg.includes("Could not establish connection") || errorMsg.includes("Receiving end does not exist"))) {
            console.log("Content script missing. Attempting manual injection...");
            if (activityLog) {
              activityLog.innerText = "Initializing content script...";
              activityLog.classList.add("active");
            }
            try {
              const matchedPortal = detectPortalFromUrl(currTab.url);
              const scriptToInject = matchedPortal ? matchedPortal.script : "dist/arbeitsagentur_script.js";
              await chrome.scripting.executeScript({
                target: { tabId: currTab.id },
                files: [scriptToInject]
              });
              setTimeout(() => sendMessageToTab(message, callback, retryCount + 1), 500);
            } catch (injectError) {
              console.error("Injection failed:", injectError);
              if (callback) callback(null);
            }
          } else if (callback) {
            callback(null);
          }
          return;
        }
        if (callback) callback(response);
      });
    }
    function syncSettings() {
      sendMessageToTab({ settings: getSettings() });
    }
    function saveSettings() {
      chrome.storage.local.set(getSettings());
      syncSettings();
    }
    function handleLimitUpdate() {
      const rawVal = parseInt(limitInput.value);
      const newLimit = isNaN(rawVal) || rawVal < 1 ? 50 : rawVal;
      if (gmapsLimitInput && gmapsLimitInput.value !== String(newLimit)) {
        gmapsLimitInput.value = String(newLimit);
      }
      chrome.storage.local.set({ targetLimit: newLimit });
      updateProgress();
      if (activePortalLabel) {
        chrome.storage.local.get(["portalLimits"], (res) => {
          const limits = res.portalLimits || {};
          const key = activePortalLabel.toLowerCase().replace(/[^a-z]/g, "");
          limits[key] = newLimit;
          chrome.storage.local.set({ portalLimits: limits });
        });
      }
      sendMessageToTab({ action: "updateLimit", limit: newLimit }, () => {
      });
    }
    function refreshCurrentTabOffers() {
      if (!tab || !tab.id || !isUrlValid(tab.url)) return;
      sendMessageToTab({ action: "getInitialInfo" }, (response) => {
        if (!response) return;
        if (response.total !== void 0 && response.total !== null) {
          totalDisplay.innerText = response.total;
          updateProgress();
        }
        if (response.runLimit && (response.isScraping || response.isPaused) && String(limitInput.value) !== String(response.runLimit)) {
          limitInput.value = response.runLimit;
          if (gmapsLimitInput) gmapsLimitInput.value = String(response.runLimit);
        }
        if (response.scrapedCount !== void 0) {
          const displayCount = response.runLimit && response.runCount !== void 0 ? response.runCount : response.scrapedCount;
          countDisplay.innerText = displayCount;
          updateProgress(displayCount);
        }
        if (response.isScraping) {
          updateUI(response.isPaused ? "paused" : "running");
        } else if (response.scrapedCount > 0) {
          updateUI("finished");
        } else {
          updateUI("idle");
        }
        if ((response.total === void 0 || response.total === null) && !response.isScraping) {
          sendMessageToTab({ action: "countResults" }, (countResponse) => {
            if (countResponse && countResponse.total !== void 0) {
              totalDisplay.innerText = countResponse.total;
              limitInput.value = clampLimitWithTotal(limitInput.value, countResponse.total);
              updateProgress();
            }
          });
        }
      });
    }
    async function loadState() {
      const result = await new Promise((resolve) => {
        chrome.storage.local.get(POPUP_STORAGE_KEYS, resolve);
      });
      const skeleton = document.getElementById("status-skeleton");
      if (skeleton) {
        skeleton.style.transition = "opacity 0.2s ease";
        skeleton.style.opacity = "0";
        setTimeout(() => skeleton.remove(), 200);
      }
      notifyCaptchaCheckbox.checked = result.notifyCaptcha === true;
      notifyFinishCheckbox.checked = result.notifyFinish !== false;
      if (autoExportCheckbox) {
        autoExportCheckbox.checked = result.autoExport === true;
      }
      if (deepEmailLookupCheckbox || gmapsDeepLookupCheckbox) {
        let resolvedDeep = result.deepEmailLookup === true;
        if (typeof chrome !== "undefined" && chrome.permissions && chrome.permissions.contains) {
          const hasPerm = await new Promise((resolve) => {
            chrome.permissions.contains({ origins: ["http://*/*", "https://*/*"] }, resolve);
          });
          resolvedDeep = resolveDeepEmailSetting(result.deepEmailLookup, hasPerm);
          if (!hasPerm && result.deepEmailLookup) {
            chrome.storage.local.set({ deepEmailLookup: false });
          }
        }
        if (deepEmailLookupCheckbox) deepEmailLookupCheckbox.checked = resolvedDeep;
        if (gmapsDeepLookupCheckbox) gmapsDeepLookupCheckbox.checked = resolvedDeep;
      }
      if (result.scrapedData) {
        const restoredCount = resolveRestoredCount(result.lastDisplayCount, result.scrapedData);
        countDisplay.innerText = restoredCount;
        downloadExcelBtn.disabled = result.scrapedData.length === 0;
        if (copyEmailsBtn) copyEmailsBtn.disabled = result.scrapedData.length === 0;
        updateProgress();
      }
      const portalKey = activePortalLabel ? activePortalLabel.toLowerCase().replace(/[^a-z]/g, "") : "";
      if (result.targetLimit && !(portalKey && uiPrefs.portalLimits && uiPrefs.portalLimits[portalKey])) {
        limitInput.value = result.targetLimit;
        if (gmapsLimitInput) gmapsLimitInput.value = String(result.targetLimit);
        updateProgress();
      } else if (gmapsLimitInput) {
        gmapsLimitInput.value = limitInput.value;
      }
      const startup = resolveStartupState(result, tab, activePortalLabel);
      if (startup.mode === "check_other_tab") {
        chrome.tabs.get(startup.otherTabId, (otherTab) => {
          if (chrome.runtime.lastError || !otherTab) {
            chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null });
            updateUI(result.scrapedData && result.scrapedData.length > 0 ? "finished" : "idle");
            refreshCurrentTabOffers();
          } else {
            showConflictBanner({
              otherTabId: startup.otherTabId,
              portalName: startup.activePortal,
              strings: i18n[currentLang],
              updateUI,
              toastContainer
            });
            updateUI("idle");
          }
        });
      } else if (startup.mode === "query_active_tab") {
        sendMessageToTab({ action: "getInitialInfo" }, (response) => {
          if (response && (response.isScraping || response.isPaused)) {
            if (response.total !== void 0 && response.total !== null) {
              totalDisplay.innerText = response.total;
            }
            if (response.runLimit && String(limitInput.value) !== String(response.runLimit)) {
              limitInput.value = response.runLimit;
              if (gmapsLimitInput) gmapsLimitInput.value = String(response.runLimit);
            }
            if (response.scrapedCount !== void 0) {
              const displayCount = response.runLimit && response.runCount !== void 0 ? response.runCount : response.scrapedCount;
              countDisplay.innerText = displayCount;
              updateProgress(displayCount);
            }
            updateUI(response.isPaused ? "paused" : "running");
          } else {
            showResumeBanner({
              leadCount: result.scrapedData ? result.scrapedData.length : 0,
              strings: i18n[currentLang],
              activePortalLabel
            });
            updateUI("idle");
          }
        });
      } else if (startup.mode === "conflict") {
        showConflictBanner({
          otherTabId: startup.otherTabId,
          portalName: startup.activePortal,
          strings: i18n[currentLang],
          updateUI,
          toastContainer
        });
        updateUI("idle");
      } else if (startup.mode === "finished") {
        updateUI("finished");
        PopupMetrics.restoreFinished(metricsRow, result);
        refreshCurrentTabOffers();
      } else {
        updateUI("idle");
        refreshCurrentTabOffers();
      }
      syncSettings();
    }
    function ensureXlsxLoaded() {
      if (typeof XLSX !== "undefined") return Promise.resolve();
      if (xlsxLoadPromise) return xlsxLoadPromise;
      xlsxLoadPromise = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "xlsx.mini.min.js";
        s.onload = () => resolve();
        s.onerror = (err) => {
          xlsxLoadPromise = null;
          reject(err);
        };
        document.head.appendChild(s);
      });
      return xlsxLoadPromise;
    }
    function fetchCurrentDataset(cb) {
      sendMessageToTab({ action: "getData" }, (response) => {
        if (response && response.data && response.data.length > 0) {
          cb(response.data);
        } else {
          chrome.storage.local.get(["scrapedData"], (res) => {
            cb(res && res.scrapedData || []);
          });
        }
      });
    }
    function triggerExport(isAuto = false, explicitData = null) {
      const doExport = async (data) => {
        if (!data || data.length === 0) return;
        try {
          await ensureXlsxLoaded();
          downloadExcel(data);
          const toastKey = isAuto ? "toastAutoExported" : "toastExported";
          showToast(toastContainer, i18n[currentLang][toastKey], "success");
        } catch (err) {
          console.error("Failed to export leads:", err);
          showToast(toastContainer, i18n[currentLang]["toastError"], "error");
        }
      };
      if (explicitData) {
        doExport(explicitData);
        return;
      }
      fetchCurrentDataset((allData) => {
        const scoped = getFilteredData ? getFilteredData(allData) : allData;
        doExport(scoped.length > 0 || !isAuto ? scoped : allData);
      });
    }
    function syncLeadMutations(nextList, removedCount = 1, toastKey = "toastLeadDeleted", removedKeys = []) {
      const remainingPortalCount = activePortalLabel ? nextList.filter((d) => d && d.source === activePortalLabel).length : nextList.length;
      countDisplay.innerText = String(nextList.length === 0 ? 0 : remainingPortalCount || nextList.length);
      const empty = nextList.length === 0;
      if (downloadExcelBtn) downloadExcelBtn.disabled = empty;
      if (copyEmailsBtn) copyEmailsBtn.disabled = empty;
      updateProgress();
      const payload = {
        scrapedData: nextList,
        lastDisplayCount: remainingPortalCount || nextList.length
      };
      if (Array.isArray(removedKeys) && removedKeys.length > 0) {
        payload.scrapedDataSync = {
          nonce: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          action: "remove",
          keys: removedKeys
        };
      }
      chrome.storage.local.set(payload, () => {
        renderPreviewTable(nextList);
        const tpl = i18n[currentLang][toastKey] || "Updated leads";
        showToast(toastContainer, tpl.replace("{count}", String(removedCount)), "info");
      });
    }
    PopupMetrics.init({
      elapsedTime: document.getElementById("elapsed-time"),
      scrapeSpeed: document.getElementById("scrape-speed"),
      etaTime: document.getElementById("eta-time"),
      limitInput,
      getI18nString: (key) => i18n[currentLang][key]
    });
    const { updatePreviewFromStorage, renderPreviewTable, getFilteredData } = createPreviewController({
      previewSection: document.getElementById("preview-section"),
      previewCount: document.getElementById("preview-count"),
      previewTbody: document.getElementById("preview-tbody"),
      previewEmpty: document.getElementById("preview-empty"),
      previewTableWrap: document.getElementById("preview-table-wrap"),
      previewFooterNote: document.getElementById("preview-footer-note"),
      previewToolbar: document.getElementById("preview-toolbar"),
      previewSearch: document.getElementById("preview-search"),
      previewPortalPills: document.getElementById("preview-portal-pills"),
      previewClearFilteredBtn: document.getElementById("preview-clear-filtered-btn"),
      sendMessageToTab,
      getStrings: () => i18n[currentLang],
      onFilterChange: ({ filtered }) => {
        lastFilteredCount = filtered;
        updateExportButtonCounts(filtered);
      },
      onDeleteLead: (targetLead) => {
        const targetKey = leadIdentityKey(targetLead);
        chrome.storage.local.get(["scrapedData"], (res) => {
          const current = Array.isArray(res && res.scrapedData) ? res.scrapedData : [];
          let deleted = false;
          const next = current.filter((item) => {
            if (!deleted && leadIdentityKey(item) === targetKey) {
              deleted = true;
              return false;
            }
            return true;
          });
          syncLeadMutations(next, 1, "toastLeadDeleted", [targetKey]);
        });
      },
      onClearFiltered: ({ portal, query }) => {
        chrome.storage.local.get(["scrapedData"], (res) => {
          const current = Array.isArray(res && res.scrapedData) ? res.scrapedData : [];
          const matched = new Set(filterPreviewLeads(current, { portal, query }));
          if (matched.size === 0) return;
          const descTpl = i18n[currentLang]?.clearFilteredDesc || "Are you sure you want to delete all {count} matching lead(s) from this view?";
          openConfirmModal({
            title: i18n[currentLang]?.clearFilteredTitle || "Clear Matching Leads",
            desc: descTpl.replace("{count}", String(matched.size)),
            onConfirm: () => {
              const removedKeys = Array.from(matched).map(leadIdentityKey);
              const next = current.filter((item) => !matched.has(item));
              syncLeadMutations(next, matched.size, "toastFilteredCleared", removedKeys);
            }
          });
        });
      }
    });
    refreshPreviewOnLang = () => updatePreviewFromStorage(true);
    tabJobs.addEventListener("click", () => switchTab(tabJobs));
    tabGmaps.addEventListener("click", () => switchTab(tabGmaps));
    if (tabHistory) {
      tabHistory.addEventListener("click", () => switchTab(tabHistory));
    }
    if (tabNav) {
      tabNav.addEventListener("keydown", (e) => {
        const currentIdx = allTabs.indexOf(document.activeElement);
        if (currentIdx === -1) return;
        let nextIdx = -1;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          nextIdx = (currentIdx + 1) % allTabs.length;
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          nextIdx = (currentIdx - 1 + allTabs.length) % allTabs.length;
        } else if (e.key === "Home") {
          nextIdx = 0;
        } else if (e.key === "End") {
          nextIdx = allTabs.length - 1;
        }
        if (nextIdx !== -1) {
          e.preventDefault();
          switchTab(allTabs[nextIdx]);
          allTabs[nextIdx].focus();
        }
      });
    }
    if (headerLangSelect) {
      headerLangSelect.addEventListener("change", (e) => applyLanguage(e.target.value));
    }
    if (settingsLangDropdown) {
      settingsLangDropdown.addEventListener("change", (e) => applyLanguage(e.target.value));
    }
    themeToggleBtn.addEventListener("click", () => {
      let effectiveTheme = currentTheme;
      if (currentTheme === "system") {
        effectiveTheme = document.body.hasAttribute("data-theme") ? "dark" : "light";
      }
      applyTheme(effectiveTheme === "light" ? "dark" : "light");
    });
    if (settingsThemeDropdown) {
      settingsThemeDropdown.addEventListener("change", (e) => applyTheme(e.target.value));
    }
    notifyCaptchaCheckbox.addEventListener("change", saveSettings);
    notifyFinishCheckbox.addEventListener("change", saveSettings);
    if (autoExportCheckbox) {
      autoExportCheckbox.addEventListener("change", saveSettings);
    }
    function bindDeepLookupToggle(sourceEl, mirrorEl) {
      if (!sourceEl) return;
      sourceEl.addEventListener("change", () => {
        if (mirrorEl) mirrorEl.checked = sourceEl.checked;
        if (sourceEl.checked) {
          if (typeof chrome !== "undefined" && chrome.permissions && chrome.permissions.request) {
            chrome.permissions.request({ origins: ["http://*/*", "https://*/*"] }, (granted) => {
              sourceEl.checked = Boolean(granted);
              if (mirrorEl) mirrorEl.checked = Boolean(granted);
              chrome.storage.local.set({ deepEmailLookup: Boolean(granted) });
              syncSettings();
              if (granted) {
                showToast(
                  toastContainer,
                  i18n[currentLang]?.deepEmailPermissionGranted || "Website permissions granted",
                  "success"
                );
              } else {
                showToast(
                  toastContainer,
                  i18n[currentLang]?.deepEmailPermissionDenied || "Permissions required for deep lookup",
                  "warning"
                );
              }
            });
          } else {
            saveSettings();
          }
        } else {
          saveSettings();
        }
      });
    }
    bindDeepLookupToggle(deepEmailLookupCheckbox, gmapsDeepLookupCheckbox);
    bindDeepLookupToggle(gmapsDeepLookupCheckbox, deepEmailLookupCheckbox);
    limitInput.addEventListener("input", handleLimitUpdate);
    limitInput.addEventListener("change", handleLimitUpdate);
    if (maxBtn) {
      maxBtn.addEventListener("click", () => {
        const totalText = (totalDisplay.innerText || "").replace(/[^0-9]/g, "");
        const total = parseInt(totalText);
        if (total && total > 0) {
          limitInput.value = total;
          limitInput.dispatchEvent(new Event("change"));
          maxBtn.style.background = "rgba(99, 102, 241, 0.4)";
          setTimeout(() => {
            maxBtn.style.background = "";
          }, 300);
        }
      });
    }
    startBtn.addEventListener("click", async () => {
      const limit = parseInt(limitInput.value) || 50;
      chrome.storage.local.set({ targetLimit: limit });
      const [currTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!currTab || !currTab.id || !isUrlValid(currTab.url)) {
        showToast(toastContainer, i18n[currentLang]["openPortalFirst"], "warning");
        if (activityLog) {
          activityLog.innerText = i18n[currentLang]["openPortalFirst"];
        }
        const portalGrid = document.querySelector(".portals-grid");
        if (portalGrid) {
          portalGrid.style.transition = "transform 0.15s ease";
          portalGrid.style.transform = "scale(1.02)";
          setTimeout(() => {
            portalGrid.style.transform = "";
          }, 300);
        }
        return;
      }
      const lockState = await new Promise((resolve) => {
        chrome.storage.local.get(["scrapedData", "isScraping", "activeTabId", "activePortal"], resolve);
      });
      if (lockState && lockState.isScraping && lockState.activeTabId && lockState.activeTabId !== currTab.id) {
        let isOtherAlive = false;
        try {
          const other = await chrome.tabs.get(lockState.activeTabId);
          if (other) isOtherAlive = true;
        } catch {
          isOtherAlive = false;
        }
        if (isOtherAlive) {
          showConflictBanner({
            otherTabId: lockState.activeTabId,
            portalName: lockState.activePortal,
            strings: i18n[currentLang],
            updateUI,
            toastContainer
          });
          showToast(toastContainer, i18n[currentLang]["conflictBannerTitle"], "warning");
          return;
        } else {
          await new Promise((resolve) => {
            chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null }, resolve);
          });
        }
      }
      const portalForTab = detectPortalFromUrl(currTab.url)?.label || activePortalLabel || "";
      const existingLeads = Array.isArray(lockState?.scrapedData) ? lockState.scrapedData : [];
      const existingPortalCount = portalForTab ? existingLeads.filter((d) => d && d.source === portalForTab).length : 0;
      let effectiveLimit = limit;
      if (existingPortalCount > 0 && effectiveLimit <= existingPortalCount) {
        effectiveLimit = existingPortalCount + limit;
        limitInput.value = String(effectiveLimit);
        if (gmapsLimitInput) gmapsLimitInput.value = String(effectiveLimit);
        chrome.storage.local.set({ targetLimit: effectiveLimit });
        if (portalForTab) {
          chrome.storage.local.get(["portalLimits"], (res) => {
            const limits = res && res.portalLimits || {};
            const key = portalForTab.toLowerCase().replace(/[^a-z]/g, "");
            limits[key] = effectiveLimit;
            chrome.storage.local.set({ portalLimits: limits });
          });
        }
      }
      sendMessageToTab(
        { action: "start", limit: effectiveLimit, perRunLimit: false, tabId: currTab.id, settings: getSettings() },
        (response) => {
          if (response && response.status === "started") {
            if (countDisplay) {
              if (countDisplay._countTimer) {
                clearInterval(countDisplay._countTimer);
                countDisplay._countTimer = null;
              }
              countDisplay._targetCount = null;
              countDisplay.innerText = String(existingPortalCount);
            }
            updateProgress(existingPortalCount);
            chrome.storage.local.set({ lastDisplayCount: existingPortalCount });
            updateUI("running");
          } else if (!response) {
            statusText.innerText = i18n[currentLang]["refreshPage"];
            showToast(toastContainer, i18n[currentLang]["refreshPage"], "warning");
          }
        }
      );
    });
    pauseBtn.addEventListener("click", () => {
      sendMessageToTab({ action: "pause" }, (response) => {
        if (response && response.status === "paused") {
          updateUI("paused");
        }
      });
    });
    resumeBtn.addEventListener("click", () => {
      sendMessageToTab({ action: "resume" }, (response) => {
        if (response && response.status === "resumed") {
          updateUI("running");
        }
      });
    });
    stopBtn.addEventListener("click", () => {
      sendMessageToTab({ action: "stop" }, (response) => {
        if (response && response.status === "stopped") {
          updateUI("idle");
        }
      });
    });
    if (replayOnboardingBtn) {
      replayOnboardingBtn.addEventListener("click", () => {
        PopupOnboarding.show(0);
      });
    }
    resetBtn.addEventListener("click", () => {
      openConfirmModal({
        title: i18n[currentLang]["modalTitle"],
        desc: i18n[currentLang]["modalDesc"],
        onConfirm: () => {
          chrome.storage.local.get(["activeTabId", "gmapsBatchState"], (lockRes) => {
            const prevTabId = lockRes?.activeTabId || lockRes?.gmapsBatchState?.tabId || null;
            const finishResetUi = () => {
              countDisplay.innerText = "0";
              totalDisplay.innerText = "—";
              downloadExcelBtn.disabled = true;
              if (copyEmailsBtn) copyEmailsBtn.disabled = true;
              lastFilteredCount = 0;
              updateExportButtonCounts(0);
              renderPreviewTable([]);
              updateProgress();
              updateUI("idle");
              PopupGmaps.updateQueueStatus({ active: false });
              if (typeof chrome.runtime?.sendMessage === "function") {
                chrome.runtime.sendMessage({ action: "badgeClear", tabId: tab?.id || prevTabId || void 0 });
              }
              showToast(toastContainer, i18n[currentLang]["toastReset"], "info");
              if (tab && tab.id && isUrlValid(tab.url)) {
                sendMessageToTab({ action: "countResults" }, (countResponse) => {
                  if (countResponse && countResponse.total !== void 0) {
                    totalDisplay.innerText = countResponse.total;
                    updateProgress();
                  }
                });
              }
            };
            const clearStorageAndFinish = () => {
              const batchReset = lockRes?.gmapsBatchState ? { ...lockRes.gmapsBatchState, active: false } : void 0;
              const patch = {
                scrapedData: [],
                isScraping: false,
                isPaused: false,
                activeTabId: null,
                lastDisplayCount: 0,
                ...batchReset ? { gmapsBatchState: batchReset } : {}
              };
              const keysToRemove = [...PORTAL_SESSION_KEYS, "waitingForCaptcha"];
              if (typeof chrome.storage.local.remove === "function") {
                chrome.storage.local.remove(keysToRemove, () => {
                  chrome.storage.local.set(patch, finishResetUi);
                });
              } else {
                chrome.storage.local.set(patch, finishResetUi);
              }
            };
            if (prevTabId && chrome.tabs && typeof chrome.tabs.sendMessage === "function") {
              chrome.tabs.sendMessage(prevTabId, { action: "reset" }, () => {
                void chrome.runtime?.lastError;
                if (tab && tab.id && tab.id !== prevTabId && isUrlValid(tab.url)) {
                  sendMessageToTab({ action: "reset" }, () => clearStorageAndFinish());
                } else {
                  clearStorageAndFinish();
                }
              });
            } else if (tab && tab.id && isUrlValid(tab.url)) {
              sendMessageToTab({ action: "reset" }, () => clearStorageAndFinish());
            } else {
              clearStorageAndFinish();
            }
          });
        }
      });
    });
    arbeitsagenturBtn.addEventListener("click", () => {
      chrome.tabs.create({
        url: "https://www.arbeitsagentur.de/jobsuche/suche?angebotsart=4&id=17907-44005832-32-S"
      });
    });
    ausbildungBtn.addEventListener("click", () => {
      chrome.tabs.create({ url: "https://www.ausbildung.de/" });
    });
    aubiplusBtn.addEventListener("click", () => {
      chrome.tabs.create({ url: "https://www.aubi-plus.de/" });
    });
    if (azubiBtn) {
      azubiBtn.addEventListener("click", () => {
        chrome.tabs.create({ url: "https://www.azubi.de/ausbildungsplatz" });
      });
    }
    PopupGmaps.init({
      keywordInput: gmapsKeyword,
      cityInput: gmapsCity,
      keywordDropdown: document.getElementById("gmaps-keyword-dropdown"),
      cityDropdown: document.getElementById("gmaps-city-dropdown"),
      searchBtn: gmapsSearchBtn,
      queueListEl: document.getElementById("gmaps-queue-list"),
      queueAddBtn: document.getElementById("gmaps-queue-add-btn"),
      queueRunBtn: document.getElementById("gmaps-queue-run-btn"),
      queueStopBtn: document.getElementById("gmaps-queue-stop-btn"),
      queueClearBtn: document.getElementById("gmaps-queue-clear-btn"),
      queueStatusEl: document.getElementById("gmaps-queue-status"),
      gmapsLimitInput,
      getLimit: () => parseInt(limitInput.value, 10) || 50,
      onLimitChange: (val) => {
        limitInput.value = String(val);
        handleLimitUpdate();
      },
      getSettings,
      toastContainer,
      getI18nString: (key) => i18n[currentLang][key],
      onSearchComplete: () => tabJobs.click()
    });
    downloadExcelBtn.addEventListener("click", () => triggerExport(false));
    if (copyEmailsBtn) {
      copyEmailsBtn.addEventListener("click", () => {
        const doCopy = async (data) => {
          if (!data || data.length === 0) {
            showToast(toastContainer, i18n[currentLang]["toastNoEmails"], "warning");
            return;
          }
          const result = await copyEmailsToClipboard(data);
          if (result.success && result.count > 0) {
            const msg = (i18n[currentLang]["toastEmailsCopied"] || "Copied {count} emails to clipboard").replace(
              "{count}",
              result.count
            );
            showToast(toastContainer, msg, "success");
            const copyIcon = copyEmailsBtn.querySelector(".copy-icon");
            const checkIcon = copyEmailsBtn.querySelector(".check-icon");
            copyEmailsBtn.classList.add("copied");
            if (copyIcon) copyIcon.classList.add("hidden");
            if (checkIcon) checkIcon.classList.remove("hidden");
            setTimeout(() => {
              copyEmailsBtn.classList.remove("copied");
              if (copyIcon) copyIcon.classList.remove("hidden");
              if (checkIcon) checkIcon.classList.add("hidden");
            }, 2e3);
          } else {
            showToast(toastContainer, i18n[currentLang]["toastNoEmails"], "warning");
          }
        };
        fetchCurrentDataset((allData) => {
          const scoped = getFilteredData ? getFilteredData(allData) : allData;
          doCopy(scoped);
        });
      });
    }
    if (clearHistoryBtn) {
      clearHistoryBtn.addEventListener("click", () => {
        openConfirmModal({
          title: i18n[currentLang]["clearHistoryTitle"],
          desc: i18n[currentLang]["clearHistoryDesc"],
          onConfirm: () => {
            chrome.storage.local.set(
              {
                scrapingHistory: [],
                sessionDatasets: {},
                lifetimeStats: { totalLeads: 0, totalChecked: 0, sessionsCount: 0, portalStats: {} }
              },
              () => {
                renderHistoryView();
                showToast(toastContainer, i18n[currentLang]["toastReset"], "info");
              }
            );
          }
        });
      });
    }
    chrome.runtime.onMessage.addListener((request) => {
      if (request.action === "gmapsQueueProgress") {
        PopupGmaps.updateQueueStatus(request);
        return;
      }
      if (request.tabId && tab && tab.id && request.tabId !== tab.id) {
        return;
      }
      if (request.action === "progress") {
        if (request.status === "waiting_captcha") {
          updateUI("paused");
          statusText.innerText = i18n[currentLang]["waitingCaptcha"];
          activityLog.innerText = i18n[currentLang]["activityCaptcha"];
          showToast(toastContainer, i18n[currentLang]["toastCaptcha"], "warning");
        } else if (request.status === "throttling") {
          activityLog.classList.add("active", "throttling");
          activityLog.innerText = `⏳ ${i18n[currentLang]["throttling"]}`;
        } else {
          const displayCount = request.runLimit && request.runCount !== void 0 ? request.runCount : request.portalCount !== void 0 ? request.portalCount : request.count;
          const isEditingLimit = typeof document !== "undefined" && (document.activeElement === limitInput || document.activeElement === gmapsLimitInput);
          if (request.runLimit && !isEditingLimit && String(limitInput.value) !== String(request.runLimit)) {
            limitInput.value = request.runLimit;
            if (gmapsLimitInput) gmapsLimitInput.value = String(request.runLimit);
          }
          animateCount(countDisplay, displayCount);
          const sessionCount = request.runCount !== void 0 ? request.runCount : displayCount;
          PopupMetrics.updateMetrics(displayCount || 0, sessionCount || 0);
          activityLog.classList.remove("throttling");
          if (request.currentTitle) {
            activityLog.innerText = _decodeEntities(request.currentTitle);
          }
          updateProgress(displayCount);
          downloadExcelBtn.disabled = false;
          if (copyEmailsBtn) copyEmailsBtn.disabled = false;
          updatePreviewFromStorage();
        }
      } else if (request.action === "finished") {
        const displayCount = request.runLimit && request.runCount !== void 0 ? request.runCount : request.portalCount !== void 0 ? request.portalCount : request.count;
        if (request.runLimit && String(limitInput.value) !== String(request.runLimit)) {
          limitInput.value = request.runLimit;
          if (gmapsLimitInput) gmapsLimitInput.value = String(request.runLimit);
        }
        animateCount(countDisplay, displayCount);
        updateProgress(displayCount);
        activityLog.classList.remove("throttling");
        if (!(request.early || request.empty || request.selectorDrift)) {
          fireConfetti();
        }
        setTimeout(() => {
          updateUI("finished", request);
        }, 420);
        downloadExcelBtn.disabled = false;
        if (copyEmailsBtn) copyEmailsBtn.disabled = false;
        const count = displayCount || 0;
        const sessionCount = request.runCount !== void 0 ? request.runCount : count;
        chrome.storage.local.set({ lastDisplayCount: count });
        PopupMetrics.saveFinalMetrics(count, sessionCount);
        if (request.selectorDrift && count === 0) {
          showToast(
            toastContainer,
            i18n[currentLang]["toastSelectorDrift"] || "Portal layout may have changed (0 listings matched)",
            "warning"
          );
        } else {
          showToast(toastContainer, `${i18n[currentLang]["toastFinished"]} — ${count} leads`, "success");
        }
        if (historyView && historyView.classList.contains("active-view")) {
          renderHistoryView();
        }
        updatePreviewFromStorage(true);
        if (autoExportCheckbox && autoExportCheckbox.checked && count > 0) {
          if (request.autoExported) {
            showToast(toastContainer, i18n[currentLang]["toastAutoExported"], "success");
          } else {
            triggerExport(true);
          }
        }
      } else if (request.action === "stopped") {
        updateUI("idle");
      } else if (request.action === "error") {
        updateUI("error", request.message || "Scraping stopped unexpectedly.");
        showToast(toastContainer, i18n[currentLang]["toastError"], "error");
      }
    });
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activePortalLabel = detectActivePortal(tab ? tab.url : "");
    uiPrefs = await new Promise((resolve) => {
      chrome.storage.local.get(["uiLang", "uiTheme", "portalLimits"], resolve);
    });
    const initialLang = uiPrefs.uiLang || getDefaultBrowserLanguage();
    applyLanguage(initialLang);
    applyTheme(uiPrefs.uiTheme || "system");
    if (activePortalLabel && uiPrefs.portalLimits) {
      const key = activePortalLabel.toLowerCase().replace(/[^a-z]/g, "");
      if (uiPrefs.portalLimits[key]) {
        limitInput.value = uiPrefs.portalLimits[key];
        if (gmapsLimitInput) gmapsLimitInput.value = String(uiPrefs.portalLimits[key]);
        updateProgress();
      }
    }
    await loadState();
    updatePreviewFromStorage(true);
    PopupOnboarding.checkAndShow();
  }
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", () => {
      bindPopup();
    });
  }
})();
