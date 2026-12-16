/**
 * app.js
 * المنسق العام للتطبيق (Single Page Application Router & State Manager)
 * التحكم في شاشات العرض، التنقل السلس، الإشعارات Toast، والإعدادات
 */

const App = {
  currentView: 'dashboard',

  init() {
    // مراقبة حالة تسجيل الدخول
    Auth.init((user) => {
      this.handleAuthStateChange(user);
    });

    // ربط مستمعي الأحداث
    this.bindEvents();

    // فحص المسار المبدئي
    const hash = window.location.hash.replace('#', '') || 'dashboard';
    this.navigateTo(hash);
  },

  handleAuthStateChange(user) {
    const authWrapper = document.getElementById('auth-wrapper');
    const appWrapper = document.getElementById('app-wrapper');

    if (user) {
      if (authWrapper) authWrapper.style.display = 'none';
      if (appWrapper) appWrapper.style.display = 'flex';
      
      const userEmailEl = document.getElementById('current-user-email');
      if (userEmailEl) userEmailEl.textContent = user.email || 'صاحبة البزنس';

      // تفعيل المزامنة اللحظية مع Realtime Database
      Database.initRealtimeSync((collectionChanged) => {
        console.log(`Realtime update received for: ${collectionChanged}`);
        this.refreshCurrentView();
      });

      this.updateCloudSyncBadge();
      this.refreshCurrentView();
    } else {
      if (authWrapper) authWrapper.style.display = 'flex';
      if (appWrapper) appWrapper.style.display = 'none';
      this.updateCloudSyncBadge();
    }
  },

  async updateCloudSyncBadge() {
    const badge = document.getElementById('cloud-sync-status-badge');
    if (!badge) return;

    const status = await Database.checkCloudStatus();
    if (status.online) {
      badge.className = 'badge rounded-pill bg-success-soft text-success border border-success-subtle px-3 py-2 d-flex align-items-center gap-1';
      badge.innerHTML = '<i class="bi bi-cloud-check-fill text-success"></i><small class="fw-bold">سحابي متصل (Firebase)</small>';
      badge.title = 'قاعدة البيانات متصلة ومزامنة سحابياً بنجاح ✨';
    } else {
      const isPerm = status.permissionDenied;
      const title = status.reason || 'البيانات تحفظ محلياً على هذا الجهاز';
      badge.className = 'badge rounded-pill bg-warning-soft text-warning border border-warning-subtle px-3 py-2 d-flex align-items-center gap-1';
      badge.innerHTML = `<i class="bi bi-hdd-fill text-warning"></i><small class="fw-bold">${isPerm ? 'إذن مرفوض (Rules)' : 'تخزين محلي فقط'}</small>`;
      badge.title = title;
    }
  },

  bindEvents() {
    // 1. تسجيل الدخول
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;
        const btn = document.getElementById('login-btn');
        const errEl = document.getElementById('login-error-msg');
        const loadingState = document.getElementById('login-loading-state');
        const loadingText = document.getElementById('login-loading-text');

        btn.disabled = true;
        if (errEl) errEl.style.setProperty('display', 'none', 'important');
        if (loadingState) {
          loginForm.style.display = 'none';
          loadingState.style.display = 'block';
          if (loadingText) {
            loadingText.className = 'mt-3 mb-0 fw-bold small text-muted';
            loadingText.textContent = 'جارٍ التحقق من البيانات...';
          }
        }

        const loginStartTime = Date.now();
        const result = await Auth.login(email, password);
        btn.disabled = false;

        if (result.success) {
          const elapsed = Date.now() - loginStartTime;
          const minLoadingDuration = 2000;
          const remainingDelay = Math.max(0, minLoadingDuration - elapsed);

          setTimeout(() => {
            if (loadingText) {
              loadingText.className = 'mt-3 mb-0 fw-bold small text-success';
              loadingText.innerHTML = '<i class="bi bi-check-circle-fill me-1"></i> تم تسجيل الدخول بنجاح!';
            }
            setTimeout(() => {
              if (loadingState) loadingState.style.display = 'none';
              loginForm.style.display = 'block';
              App.handleAuthStateChange(result.user);
              App.navigateTo('dashboard');
            }, 1000);
          }, remainingDelay);
        } else {
          if (loadingState) loadingState.style.display = 'none';
          loginForm.style.display = 'block';
          if (errEl) {
            const errText = document.getElementById('login-error-text');
            if (errText) {
              errText.textContent = result.error;
            } else {
              errEl.textContent = result.error;
            }
            errEl.style.removeProperty('display');
            errEl.style.display = 'flex';
            
            // إخفاء تلقائي للرسالة بعد 6 ثوانٍ
            clearTimeout(window._loginErrTimer);
            window._loginErrTimer = setTimeout(() => {
              errEl.style.setProperty('display', 'none', 'important');
            }, 6000);
          }
        }
      });
    }

    // إظهار/إخفاء كلمة المرور
    const togglePassBtn = document.getElementById('toggle-password-btn');
    if (togglePassBtn) {
      togglePassBtn.addEventListener('click', () => {
        const passInput = document.getElementById('login-password');
        const icon = togglePassBtn.querySelector('i');
        if (passInput.type === 'password') {
          passInput.type = 'text';
          icon.className = 'bi bi-eye-slash';
        } else {
          passInput.type = 'password';
          icon.className = 'bi bi-eye';
        }
      });
    }

    // استعادة كلمة المرور عبر واجهة الموقع المنبثقة بدلاً من alert()
    const forgotPassBtn = document.getElementById('forgot-password-link');
    if (forgotPassBtn) {
      forgotPassBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value.trim();
        if (!email) {
          App.showToast('يرجى كتابة بريدك الإلكتروني في الحقل أولاً لإرسال رابط الاستعادة', 'error');
          return;
        }
        const res = await Auth.resetPassword(email);
        if (res.success) {
          App.showToast(res.message, 'success');
        } else {
          App.showToast(res.error, 'error');
        }
      });
    }

    // تسجيل الخروج
    const logoutBtns = document.querySelectorAll('.action-logout-btn');
    logoutBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        if (confirm('هل ترغبين بالتأكيد في تسجيل الخروج؟')) {
          Auth.logout();
        }
      });
    });

    // نماذج البزنس والمبيعات والمصروفات
    const bizForm = document.getElementById('business-form');
    if (bizForm) bizForm.addEventListener('submit', (e) => Businesses.handleSaveBusiness(e));

    const saleForm = document.getElementById('sale-form');
    if (saleForm) saleForm.addEventListener('submit', (e) => Sales.handleSaveSale(e));

    const expForm = document.getElementById('expense-form');
    if (expForm) expForm.addEventListener('submit', (e) => Expenses.handleSaveExpense(e));

    // زر إضافة منتج جديد داخل البزنس
    const addProdSlotBtn = document.getElementById('btn-add-product-slot');
    if (addProdSlotBtn) {
      addProdSlotBtn.addEventListener('click', () => Businesses.addProductSlot());
    }

    // تبديل طريقة إدخال التكلفة (كل منتج منفصل أو تكلفة كلية واحدة)
    document.querySelectorAll('input[name="biz-cost-mode"]').forEach(radio => {
      radio.addEventListener('change', () => Businesses.toggleCostMode());
    });

    const totalCurr = document.getElementById('biz-total-currency');
    if (totalCurr) totalCurr.addEventListener('change', () => Businesses.toggleTotalCurrencyInputs());

    const totalShipType = document.getElementById('biz-total-shipping-type');
    if (totalShipType) totalShipType.addEventListener('change', () => Businesses.toggleTotalShippingInputs());

    const totalShipCurr = document.getElementById('biz-total-shipping-currency');
    if (totalShipCurr) totalShipCurr.addEventListener('change', () => Businesses.toggleTotalShippingInputs());

    [
      'biz-total-shipping-sea-volume', 'biz-total-shipping-sea-rate',
      'biz-total-shipping-air-weight', 'biz-total-shipping-air-rate',
      'biz-total-shipping-exchange-rate'
    ].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => Businesses.calculateTotalShipping());
        el.addEventListener('change', () => Businesses.calculateTotalShipping());
      }
    });

    ['biz-total-cost-lyd', 'biz-total-cost-usd', 'biz-total-exchange-rate', 'biz-total-shipping-cost'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => Businesses.updateLiveCostSummary());
        el.addEventListener('change', () => Businesses.updateLiveCostSummary());
      }
    });

    const addTotalExtraBtn = document.getElementById('btn-add-total-additional-cost');
    if (addTotalExtraBtn) {
      addTotalExtraBtn.addEventListener('click', () => Businesses.addTotalAdditionalCostRow());
    }

    // أحداث الإعلانات الممولة (تفعيل + خيار المشاركة بين المنتجات)
    const enableAds = document.getElementById('biz-enable-ads');
    if (enableAds) {
      enableAds.addEventListener('change', () => Businesses.toggleAdsFields());
    }
    document.querySelectorAll('input[name="biz-ad-share-mode"]').forEach(radio => {
      radio.addEventListener('change', () => Businesses.toggleAdsFields());
    });

    // أحداث صورة المنتج (رفع من الجهاز أو إدخال رابط أو إزالة الصورة)
    const bizImageFile = document.getElementById('biz-image-file');
    if (bizImageFile) {
      bizImageFile.addEventListener('change', () => {
        if (bizImageFile.files && bizImageFile.files[0]) {
          const file = bizImageFile.files[0];
          const reader = new FileReader();
          reader.onload = (ev) => {
            Businesses.showImagePreview(ev.target.result, `ملف محلي: ${file.name}`);
            const urlInp = document.getElementById('biz-image-url');
            if (urlInp) urlInp.value = '';
            Businesses.existingImageUrl = '';
          };
          reader.readAsDataURL(file);
        } else {
          const urlInp = document.getElementById('biz-image-url');
          if (!urlInp || !urlInp.value.trim()) {
            if (Businesses.existingImageUrl) {
              Businesses.showImagePreview(Businesses.existingImageUrl, 'الصورة الحالية للبزنس');
            } else {
              Businesses.hideImagePreview();
            }
          }
        }
      });
    }

    const bizImageUrl = document.getElementById('biz-image-url');
    if (bizImageUrl) {
      const handleUrlChange = () => {
        const val = bizImageUrl.value.trim();
        if (val) {
          const previewUrl = Businesses.normalizeImageUrl ? Businesses.normalizeImageUrl(val) : val;
          Businesses.showImagePreview(previewUrl, 'صورة من الرابط المباشر');
          const fileInp = document.getElementById('biz-image-file');
          if (fileInp) fileInp.value = '';
          Businesses.existingImageUrl = '';
        } else {
          const fileInp = document.getElementById('biz-image-file');
          if (!fileInp || !fileInp.files || !fileInp.files[0]) {
            if (Businesses.existingImageUrl) {
              Businesses.showImagePreview(Businesses.existingImageUrl, 'الصورة الحالية للبزنس');
            } else {
              Businesses.hideImagePreview();
            }
          }
        }
      };
      bizImageUrl.addEventListener('input', handleUrlChange);
      bizImageUrl.addEventListener('change', handleUrlChange);
    }

    const clearImageBtn = document.getElementById('biz-clear-image-btn');
    if (clearImageBtn) {
      clearImageBtn.addEventListener('click', () => {
        Businesses.clearImage();
      });
    }

    // أحداث نموذج البيع الحي
    const saleBizSelect = document.getElementById('sale-business-select');
    if (saleBizSelect) saleBizSelect.addEventListener('change', () => Sales.onBusinessChange());

    const saleProdSelect = document.getElementById('sale-product-select');
    if (saleProdSelect) saleProdSelect.addEventListener('change', () => Sales.onBusinessOrQuantityChange());

    const saleQty = document.getElementById('sale-quantity');
    if (saleQty) saleQty.addEventListener('input', () => Sales.onBusinessOrQuantityChange());

    const salePrice = document.getElementById('sale-unit-price');
    if (salePrice) salePrice.addEventListener('input', () => Sales.onBusinessOrQuantityChange());

    const saleDisc = document.getElementById('sale-discount');
    if (saleDisc) saleDisc.addEventListener('input', () => Sales.onBusinessOrQuantityChange());

    const salePaid = document.getElementById('sale-paid-amount');
    if (salePaid) salePaid.addEventListener('input', () => { salePaid.dataset.manual = 'true'; });

    // أحداث المصروفات
    const expBizSelect = document.getElementById('expense-business-select');
    if (expBizSelect) expBizSelect.addEventListener('change', () => Expenses.onBusinessChange());

    const expCurrency = document.getElementById('expense-currency');
    if (expCurrency) expCurrency.addEventListener('change', () => Expenses.toggleCurrency());

    // أحداث الفلاتر
    const bizSearch = document.getElementById('business-search-input');
    if (bizSearch) bizSearch.addEventListener('input', () => Businesses.renderActiveList());

    const archiveSearch = document.getElementById('archive-search-input');
    if (archiveSearch) archiveSearch.addEventListener('input', () => Archive.renderArchiveList());

    const archiveSort = document.getElementById('archive-sort-select');
    if (archiveSort) archiveSort.addEventListener('change', () => Archive.renderArchiveList());

    const salesFilter = document.getElementById('sales-filter-business');
    if (salesFilter) salesFilter.addEventListener('change', () => Sales.renderAllSalesView());

    const expFilterBiz = document.getElementById('expense-filter-business');
    if (expFilterBiz) expFilterBiz.addEventListener('change', () => Expenses.renderExpensesView());

    const expFilterCat = document.getElementById('expense-filter-category');
    if (expFilterCat) expFilterCat.addEventListener('change', () => Expenses.renderExpensesView());

    // حفظ إعدادات Firebase من واجهة الإعدادات
    const fbSettingsForm = document.getElementById('firebase-settings-form');
    if (fbSettingsForm) {
      fbSettingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const cfg = {
          apiKey: document.getElementById('cfg-api-key').value.trim(),
          databaseURL: document.getElementById('cfg-database-url').value.trim(),
          authDomain: document.getElementById('cfg-auth-domain').value.trim(),
          projectId: document.getElementById('cfg-project-id').value.trim(),
          storageBucket: document.getElementById('cfg-storage-bucket').value.trim(),
          appId: document.getElementById('cfg-app-id').value.trim()
        };
        FirebaseApp.saveConfig(cfg);
        alert('تم حفظ إعدادات Firebase Realtime Database بنجاح وإعادة تشغيل التطبيق.');
      });
    }

    // زر مزامنة البيانات المحلية إلى سحابة Firebase
    const syncLocalBtn = document.getElementById('btn-sync-local-data');
    if (syncLocalBtn) {
      syncLocalBtn.addEventListener('click', async () => {
        syncLocalBtn.disabled = true;
        syncLocalBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> جارِ المزامنة والرفع...';

        const res = await Database.syncLocalDataToCloud();
        syncLocalBtn.disabled = false;
        syncLocalBtn.innerHTML = '<i class="bi bi-cloud-arrow-up-fill me-1"></i> مزامنة البيانات المحلية إلى سحابة Firebase';

        if (res.success) {
          const totalSynced = res.counts.businesses + res.counts.sales + res.counts.expenses;
          App.showToast(`تمت المزامنة بنجاح! تم رفع ${res.counts.businesses} بزنس، ${res.counts.sales} عملية بيع، ${res.counts.expenses} مصروف إلى السحابة بنجاح ☁️`, 'success');
          App.updateCloudSyncBadge();
          App.refreshCurrentView();
        } else {
          App.showToast(`فشلت المزامنة: ${res.error}`, 'error');
        }
      });
    }

    // زر إضافة بيانات تجريبية سريعة للمعاينة
    const seedDataBtn = document.getElementById('btn-seed-sample-data');
    if (seedDataBtn) {
      seedDataBtn.addEventListener('click', () => this.seedSampleData());
    }

    // مسح كافة البيانات
    const clearDataBtn = document.getElementById('btn-clear-all-data');
    if (clearDataBtn) {
      clearDataBtn.addEventListener('click', () => {
        if (confirm('تحذير: هل أنتِ متأكدة تماماً من مسح كافة بيانات البزنس والمبيعات والمصروفات؟')) {
          localStorage.removeItem('bm_local_businesses');
          localStorage.removeItem('bm_local_sales');
          localStorage.removeItem('bm_local_expenses');
          window.location.reload();
        }
      });
    }

    // استجابة للشاشات الصغيرة (Sidebar Toggle & Backdrop)
    const sidebarToggle = document.getElementById('sidebar-toggle');
    const sidebarCloseBtn = document.getElementById('sidebar-close-btn');
    const sidebarBackdrop = document.getElementById('sidebar-backdrop');
    const sidebar = document.getElementById('app-sidebar');

    const openSidebar = () => {
      if (sidebar) sidebar.classList.add('show');
      if (sidebarBackdrop) sidebarBackdrop.classList.add('active');
      document.body.classList.add('sidebar-open');
    };

    const closeSidebar = () => {
      if (sidebar) sidebar.classList.remove('show');
      if (sidebarBackdrop) sidebarBackdrop.classList.remove('active');
      document.body.classList.remove('sidebar-open');
    };

    if (sidebarToggle) sidebarToggle.addEventListener('click', openSidebar);
    if (sidebarCloseBtn) sidebarCloseBtn.addEventListener('click', closeSidebar);
    if (sidebarBackdrop) sidebarBackdrop.addEventListener('click', closeSidebar);
  },

  /**
   * التوجيه بين الأقسام (SPA Navigation)
   */
  navigateTo(viewId) {
    this.currentView = viewId;
    window.location.hash = viewId;

    // إخفاء جميع الواجهات
    const views = document.querySelectorAll('.app-view');
    views.forEach(v => v.style.display = 'none');

    // إظهار الواجهة المحددة
    const target = document.getElementById(`${viewId}-view`);
    if (target) {
      target.style.display = 'block';
    } else {
      const fallback = document.getElementById('dashboard-view');
      if (fallback) fallback.style.display = 'block';
      this.currentView = 'dashboard';
    }

    // تحديث أزرار القائمة الجانبية النشطة
    const navLinks = document.querySelectorAll('.sidebar-nav-link');
    navLinks.forEach(link => {
      if (link.getAttribute('data-view') === this.currentView) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });

    // تحديث عنوان الصفحة في الشريط العلوي
    const titles = {
      'dashboard': 'لوحة التحكم والإحصائيات',
      'active-businesses': 'البزنسات النشطة',
      'add-business': 'إضافة بزنس جديد',
      'archive': 'أرشيف البزنسات المغلقة',
      'sales': 'جميع المبيعات',
      'expenses': 'المصروفات العامة',
      'reports': 'التقارير المالية الشاملة',
      'settings': 'إعدادات النظام و Firebase'
    };
    const pageTitleEl = document.getElementById('topbar-page-title');
    if (pageTitleEl) pageTitleEl.textContent = titles[this.currentView] || 'لوحة التحكم';

    // إغلاق الشريط الجانبي في الهاتف بعد الضغط
    const sidebar = document.getElementById('app-sidebar');
    const sidebarBackdrop = document.getElementById('sidebar-backdrop');
    if (sidebar && window.innerWidth < 992) {
      sidebar.classList.remove('show');
      if (sidebarBackdrop) sidebarBackdrop.classList.remove('active');
      document.body.classList.remove('sidebar-open');
    }

    this.refreshCurrentView();
  },

  refreshCurrentView() {
    switch (this.currentView) {
      case 'dashboard':
        Dashboard.render();
        break;
      case 'active-businesses':
        Businesses.renderActiveList();
        break;
      case 'add-business':
        // لا نحتاج لإعادة الرسم
        break;
      case 'archive':
        Archive.renderArchiveList();
        break;
      case 'sales':
        Sales.renderAllSalesView();
        break;
      case 'expenses':
        Expenses.renderExpensesView();
        break;
      case 'reports':
        Reports.render();
        break;
      case 'settings':
        this.loadSettingsView();
        break;
    }
  },

  loadSettingsView() {
    const cfg = FirebaseApp.getConfig();
    if (document.getElementById('cfg-api-key')) {
      document.getElementById('cfg-api-key').value = cfg.apiKey || '';
      document.getElementById('cfg-database-url').value = cfg.databaseURL || '';
      document.getElementById('cfg-auth-domain').value = cfg.authDomain || '';
      document.getElementById('cfg-project-id').value = cfg.projectId || '';
      document.getElementById('cfg-storage-bucket').value = cfg.storageBucket || '';
      document.getElementById('cfg-app-id').value = cfg.appId || '';
    }
  },

  /**
   * عرض رسائل التنبيه العصرية Toast
   */
  showToast(message, type = 'info') {
    const toastContainer = document.getElementById('toast-container');
    if (!toastContainer) return;

    const toastId = 'toast_' + Date.now();
    const bgClass = type === 'success' ? 'bg-success text-white' : type === 'error' ? 'bg-danger text-white' : 'bg-dark text-white';
    const icon = type === 'success' ? 'bi-check-circle-fill' : type === 'error' ? 'bi-exclamation-triangle-fill' : 'bi-info-circle-fill';

    const toastHtml = `
      <div id="${toastId}" class="toast align-items-center ${bgClass} border-0 shadow-lg rounded-3 mb-2" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="d-flex">
          <div class="toast-body d-flex align-items-center gap-2">
            <i class="bi ${icon} fs-5"></i>
            <span>${message}</span>
          </div>
          <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>
      </div>
    `;

    toastContainer.insertAdjacentHTML('beforeend', toastHtml);
    const toastEl = document.getElementById(toastId);
    const bsToast = new bootstrap.Toast(toastEl, { delay: 4000 });
    bsToast.show();
    toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
  },

  /**
   * توليد عينة بيانات واقعية بنقرة واحدة لتجربة فورية مبهجة
   */
  async seedSampleData() {
    if (!confirm('هل ترغبين في ملء بيانات تجريبية توضيحية (بزنس عبايات، مكياج، ساعات مع مبيعات ومصروفات)؟')) return;

    const b1 = await Database.saveBusiness({
      name: 'بوتيك العبايات الحريرية',
      productName: 'عباءة نوار الخليجية',
      purchaseLocation: 'china',
      purchaseDate: '2026-09-15',
      totalUnits: 50,
      description: 'عبايات فاخرة قماش كريب إنترنت ياباني مع تطريز راقي',
      productImage: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=500&auto=format&fit=crop&q=60',
      currency: 'USD',
      costInUSD: 1200,
      exchangeRate: 5.2,
      shippingType: 'sea',
      shippingCurrency: 'USD',
      shippingSeaVolume: 0.5,
      shippingSeaRate: 150,
      shippingExchangeRate: 5.2,
      shippingCost: 390,
      customsCost: 0,
      additionalCosts: [{ name: 'تغليف وتطريز فاخر', amount: 100 }],
      additionalCost: 100,
      totalCostLYD: (1200 * 5.2) + 390 + 100, // 6730
      unitCost: ((1200 * 5.2) + 390 + 100) / 50, // 134.6
      enableAds: true,
      adCost: 150,
      adBudget: 150,
      adCurrency: 'LYD',
      adSpent: 0,
      status: 'active'
    });

    const b2 = await Database.saveBusiness({
      name: 'روز بيوتي - Rose Glow',
      productName: 'مجموعة أحمر الشفاه المخملي',
      purchaseLocation: 'libya',
      purchaseDate: '2026-09-20',
      totalUnits: 100,
      description: 'أرواج سائلة ثابتة 12 درجة أنثوية جذابة',
      productImage: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=500&auto=format&fit=crop&q=60',
      currency: 'LYD',
      costInLYD: 2500,
      shippingType: 'air',
      shippingCurrency: 'LYD',
      shippingAirWeight: 10,
      shippingAirRate: 15,
      shippingExchangeRate: 1,
      shippingCost: 150,
      customsCost: 0,
      additionalCosts: [{ name: 'ملصقات العلامة التجارية', amount: 50 }],
      additionalCost: 50,
      totalCostLYD: 2700,
      unitCost: 27,
      enableAds: true,
      adCost: 200,
      adBudget: 200,
      adCurrency: 'LYD',
      adSpent: 0,
      status: 'active'
    });

    // تسجيل مبيعات
    await Database.addSale({
      businessId: b1.id,
      quantity: 12,
      unitPrice: 280,
      discount: 60,
      saleExpense: 40,
      paidAmount: 3300,
      paymentStatus: 'paid',
      date: '2026-09-25',
      notes: 'طلبيات إنستغرام لزبونات طرابلس وبنغازي'
    });

    await Database.addSale({
      businessId: b2.id,
      quantity: 45,
      unitPrice: 65,
      discount: 100,
      saleExpense: 50,
      paidAmount: 2825,
      paymentStatus: 'paid',
      date: '2026-09-28',
      notes: 'عرض اليوم الوطني الخاص'
    });

    // تسجيل مصاريف
    await Database.addExpense({
      businessId: b1.id,
      category: 'ads',
      amount: 624,
      currency: 'LYD',
      exchangeRate: 1,
      date: '2026-09-22',
      description: 'حملة إعلانات ممولة فيسبوك وإنستغرام (120 دولار)'
    });

    await Database.addExpense({
      businessId: b2.id,
      category: 'packaging',
      amount: 120,
      currency: 'LYD',
      exchangeRate: 1,
      date: '2026-09-21',
      description: 'أكياس وردية فاخرة وشرائط حريرية للتغليف'
    });

    this.showToast('تمت إضافة البيانات التوضيحية بنجاح!', 'success');
    this.refreshCurrentView();
  }
};

// تشغيل التطبيق بمجرد اكتمال تحميل DOM
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

window.App = App;


// ==========================================
// تثبيت التطبيق كـ PWA (Android & iOS)
// ==========================================
(() => {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('SW registration failed:', err);
      });
    });
  }

  let deferredPrompt = null;
  const installBtns = [
    document.getElementById('pwa-install-btn'),
    document.getElementById('pwa-topbar-install-btn')
  ].filter(Boolean);

  if (installBtns.length === 0) return;

  const setInstallBtnsVisible = (visible) => {
    installBtns.forEach(btn => {
      btn.style.display = visible ? 'inline-flex' : 'none';
    });
  };

  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !window.MSStream;
  const isAndroid = /Android/i.test(navigator.userAgent);

  if (!isStandalone && (isIOS || isAndroid)) {
    setInstallBtnsVisible(true);
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!isStandalone) {
      setInstallBtnsVisible(true);
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    setInstallBtnsVisible(false);
  });

  installBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setInstallBtnsVisible(false);
        }
        deferredPrompt = null;
      } else if (isIOS) {
        const iosModalEl = document.getElementById('ios-pwa-modal');
        if (iosModalEl && window.bootstrap) {
          bootstrap.Modal.getOrCreateInstance(iosModalEl).show();
        } else {
          alert('لتثبيت التطبيق على iOS: اضغط على زر المشاركة (Share) ثم اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).');
        }
      } else {
        const androidModalEl = document.getElementById('android-pwa-modal');
        if (androidModalEl && window.bootstrap) {
          bootstrap.Modal.getOrCreateInstance(androidModalEl).show();
        } else {
          alert('لتثبيت التطبيق على أندرويد: افتح قائمة المتصفح (⋮) واختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية".');
        }
      }
    });
  });
})();
