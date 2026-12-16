/**
 * businesses.js
 * إدارة البزنسات (النشطة والجديدة والتفاصيل وتعديل وإغلاق البزنس)
 */

const Businesses = {
  currentViewingBusinessId: null,
  existingImageUrl: '',

  /**
   * ضبط وتنسيق رابط الصورة
   */
  normalizeImageUrl(url) {
    if (!url || typeof url !== 'string') return '';
    url = url.trim();
    if (!url) return '';
    if (url.startsWith('//')) {
      return 'https:' + url;
    }
    if (!/^https?:\/\//i.test(url) && !url.startsWith('data:') && !url.startsWith('blob:') && !url.startsWith('assets/')) {
      return 'https://' + url;
    }
    return url;
  },

  /**
   * عرض معاينة صورة المنتج
   */
  showImagePreview(src, labelText = 'معاينة صورة المنتج المحددة') {
    const wrapper = document.getElementById('biz-image-preview-wrapper');
    const img = document.getElementById('biz-image-preview');
    const label = document.getElementById('biz-image-preview-label');
    if (wrapper && img && src) {
      img.src = src;
      if (label && labelText) label.textContent = labelText;
      wrapper.style.display = 'block';
    }
  },

  /**
   * إخفاء معاينة صورة المنتج
   */
  hideImagePreview() {
    const wrapper = document.getElementById('biz-image-preview-wrapper');
    const img = document.getElementById('biz-image-preview');
    if (img) img.src = '';
    if (wrapper) wrapper.style.display = 'none';
  },

  /**
   * تفريغ وإزالة الصورة تماماً
   */
  clearImage() {
    const fileInp = document.getElementById('biz-image-file');
    const urlInp = document.getElementById('biz-image-url');
    if (fileInp) fileInp.value = '';
    if (urlInp) urlInp.value = '';
    this.existingImageUrl = '';
    this.hideImagePreview();
  },

  async renderActiveList() {
    const container = document.getElementById('businesses-list-container');
    if (!container) return;

    try {
      const allBusinesses = await Database.getAllBusinesses();
      const activeList = allBusinesses.filter(b => b.status !== 'closed');
      const sales = await Database.getAllSales();
      const expenses = await Database.getAllExpenses();

      const searchInput = document.getElementById('business-search-input');
      const searchTerm = searchInput ? searchInput.value.trim().toLowerCase() : '';

      const filtered = activeList.filter(b => {
        if (!searchTerm) return true;
        const prodMatch = Array.isArray(b.products) && b.products.some(p => p.name && p.name.toLowerCase().includes(searchTerm));
        return (b.name && b.name.toLowerCase().includes(searchTerm)) ||
               (b.productName && b.productName.toLowerCase().includes(searchTerm)) ||
               prodMatch;
      });

      if (filtered.length === 0) {
        container.innerHTML = `
          <div class="col-12 text-center py-5">
            <div class="empty-state-box p-5 rounded-4 bg-white shadow-sm border text-center">
              <i class="bi bi-shop-window display-4 text-pink-soft mb-3 d-block"></i>
              <h5 class="fw-bold mb-2">لا توجد بزنسات نشطة حالياً</h5>
              <p class="text-muted mb-4">ابدأي الآن بإضافة أول مشروع تجاري لمتابعة مبيعاته وأرباحه بدقة</p>
              <button class="btn btn-pink px-4 py-2 rounded-pill" onclick="App.navigateTo('add-business')">
                <i class="bi bi-plus-circle me-1"></i> إضافة بزنس جديد
              </button>
            </div>
          </div>
        `;
        return;
      }

      container.innerHTML = filtered.map(biz => {
        const bizSales = sales.filter(s => s.businessId === biz.id);
        const bizExp = expenses.filter(e => e.businessId === biz.id);
        const summary = Calculations.calculateBusinessSummary(biz, bizSales, bizExp);

        const imgSrc = biz.productImage || 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=500&auto=format&fit=crop&q=60';
        const locationBadge = biz.purchaseLocation === 'china' 
          ? '<span class="badge bg-purple-soft text-purple"><i class="bi bi-globe me-1"></i>الصين</span>'
          : '<span class="badge bg-pink-soft text-pink"><i class="bi bi-geo-alt me-1"></i>ليبيا</span>';

        const profitClass = summary.isProfit ? 'text-profit' : 'text-loss';
        const profitIcon = summary.isProfit ? 'bi-graph-up-arrow' : 'bi-graph-down-arrow';

        const productsList = Calculations.getBusinessProducts(biz);
        const productNamesText = productsList.map(p => p.name).join(' • ') || (biz.productName || 'منتج');
        const multiProductBadge = productsList.length > 1
          ? `<span class="badge bg-purple text-white me-1"><i class="bi bi-boxes me-1"></i>${productsList.length} منتجات</span>`
          : '';

        return `
          <div class="col-md-6 col-lg-4 mb-4">
            <div class="card business-card h-100 border-0 shadow-sm rounded-4 overflow-hidden position-relative">
              <div class="card-img-wrapper position-relative">
                <img src="${imgSrc}" class="card-img-top object-fit-cover" style="height: 190px;" alt="${biz.name}">
                <div class="position-absolute top-0 end-0 p-3 d-flex gap-1 flex-wrap">
                  ${multiProductBadge}
                  ${locationBadge}
                </div>
                <div class="position-absolute bottom-0 start-0 w-100 p-3 bg-gradient-dark text-white">
                  <h5 class="card-title fw-bold mb-0">${biz.name}</h5>
                  <small class="text-white-50 d-block text-truncate"><i class="bi bi-box-seam me-1"></i>${productNamesText}</small>
                </div>
              </div>

              <div class="card-body p-4">
                <!-- شريط تقدم المخزون -->
                <div class="mb-3">
                  <div class="d-flex justify-content-between text-sm mb-1">
                    <span class="text-muted">المخزون (المباع / الإجمالي)</span>
                    <span class="fw-bold">${summary.soldUnits} / ${summary.totalUnits} قطعة</span>
                  </div>
                  <div class="progress" style="height: 8px;">
                    <div class="progress-bar bg-pink" role="progressbar" style="width: ${summary.totalUnits ? (summary.soldUnits / summary.totalUnits) * 100 : 0}%"></div>
                  </div>
                  <div class="d-flex justify-content-between text-xs text-muted mt-1">
                    <span>المتبقي: ${summary.remainingUnits} قطعة</span>
                    <span>قيمة المتبقي: ${Calculations.formatCurrency(summary.remainingStockValue)}</span>
                  </div>
                </div>

                <div class="row g-2 text-center py-2 mb-3 bg-pink-subtle rounded-3">
                  <div class="col-6 border-end border-pink-soft">
                    <small class="text-muted d-block text-xs">إجمالي المبيعات</small>
                    <span class="fw-bold text-dark">${Calculations.formatCurrency(summary.totalSalesRevenue)}</span>
                  </div>
                  <div class="col-6">
                    <small class="text-muted d-block text-xs">صافي الربح / الخسارة</small>
                    <span class="fw-bold ${profitClass}">
                      <i class="bi ${profitIcon} me-1"></i>${Calculations.formatCurrency(summary.netProfitOrLoss)}
                    </span>
                  </div>
                </div>

                <div class="d-flex gap-2">
                  <button class="btn btn-outline-pink flex-grow-1 rounded-pill btn-sm py-2" onclick="Businesses.openDetailsModal('${biz.id}')">
                    <i class="bi bi-eye me-1"></i> التفاصيل والعمليات
                  </button>
                  <button class="btn btn-pink rounded-pill btn-sm px-3" onclick="Sales.openAddSaleModal('${biz.id}')" title="تسجيل بيع">
                    <i class="bi bi-cart-plus"></i>
                  </button>
                  <button class="btn btn-outline-danger rounded-circle btn-sm p-2" onclick="event.stopPropagation(); Businesses.openDeleteModal('${biz.id}')" title="حذف البزنس نهائياً">
                    <i class="bi bi-trash3"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    } catch (e) {
      console.error(e);
    }
  },

  /**
   * فتح نافذة تفاصيل البزنس الشاملة
   */
  async openDetailsModal(businessId) {
    this.currentViewingBusinessId = businessId;
    const biz = await Database.getBusinessById(businessId);
    if (!biz) return;

    const sales = await Database.getAllSales(businessId);
    const expenses = await Database.getAllExpenses(businessId);
    const summary = Calculations.calculateBusinessSummary(biz, sales, expenses);

    const productsList = Calculations.getBusinessProducts(biz);
    const productNamesDisplay = productsList.map(p => p.name).join(' + ') || (biz.productName || 'غير محدد');

    document.getElementById('biz-details-title').textContent = biz.name;
    document.getElementById('biz-details-product').textContent = productNamesDisplay;
    document.getElementById('biz-details-location').textContent = biz.purchaseLocation === 'china' ? 'الصين' : 'ليبيا';
    document.getElementById('biz-details-date').textContent = biz.purchaseDate || 'غير مسجل';

    document.getElementById('biz-details-total-units').textContent = `${summary.totalUnits} قطعة`;
    document.getElementById('biz-details-sold-units').textContent = `${summary.soldUnits} قطعة`;
    document.getElementById('biz-details-remaining-units').textContent = `${summary.remainingUnits} قطعة`;
    document.getElementById('biz-details-unit-cost').textContent = summary.isMultiProduct
      ? `${Calculations.formatCurrency(summary.unitCost)} (متوسط)`
      : Calculations.formatCurrency(summary.unitCost);

    document.getElementById('biz-details-invested').textContent = Calculations.formatCurrency(summary.totalCostLYD);
    document.getElementById('biz-details-sales').textContent = Calculations.formatCurrency(summary.totalSalesRevenue);
    document.getElementById('biz-details-cogs').textContent = Calculations.formatCurrency(summary.cogs);
    document.getElementById('biz-details-expenses').textContent = Calculations.formatCurrency(summary.totalExpenses);

    const netProfitEl = document.getElementById('biz-details-net-profit');
    netProfitEl.textContent = Calculations.formatCurrency(summary.netProfitOrLoss);
    netProfitEl.className = summary.isProfit ? 'fw-bold fs-4 text-profit' : 'fw-bold fs-4 text-loss';

    document.getElementById('biz-details-profit-rate').textContent = `${summary.profitMarginPercentage}%`;
    document.getElementById('biz-details-collected').textContent = Calculations.formatCurrency(summary.totalCollectedSales);
    document.getElementById('biz-details-receivable').textContent = Calculations.formatCurrency(summary.totalReceivable);

    // عرض تفصيل المنتجات المنفصلة داخل البزنس
    const productsSection = document.getElementById('biz-details-products-section');
    const productsGrid = document.getElementById('biz-details-products-grid');
    if (productsSection && productsGrid) {
      if (summary.productSummaries && summary.productSummaries.length > 0) {
        productsSection.style.display = 'block';
        productsGrid.innerHTML = summary.productSummaries.map((ps, idx) => {
          const pct = ps.totalUnits > 0 ? Math.min(100, (ps.soldUnits / ps.totalUnits) * 100) : 0;
          const pProfitClass = ps.isProfit ? 'text-profit' : 'text-loss';
          const adBadge = (biz.enableAds && summary.adShareMode === 'separate')
            ? `<span class="badge bg-pink-soft text-pink"><i class="bi bi-badge-ad me-1"></i>إعلان: ${Calculations.formatCurrency(ps.adCost)}</span>`
            : '';

          return `
            <div class="col-md-6">
              <div class="product-detail-card p-3 h-100 shadow-sm">
                <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                  <div>
                    <span class="badge product-slot-badge rounded-pill px-2 py-1 mb-1">منتج ${idx + 1}</span>
                    <h6 class="fw-bold mb-0 text-dark">${ps.name}</h6>
                  </div>
                  ${adBadge}
                </div>

                <div class="mb-2">
                  <div class="d-flex justify-content-between text-xs text-muted mb-1">
                    <span>المخزون: ${ps.soldUnits} مباع / ${ps.totalUnits} إجمالي</span>
                    <span class="fw-bold text-dark">المتبقي: ${ps.remainingUnits}</span>
                  </div>
                  <div class="progress" style="height: 6px;">
                    <div class="progress-bar bg-pink" style="width: ${pct}%"></div>
                  </div>
                </div>

                <div class="row g-2 text-center bg-light rounded-3 p-2 text-xs">
                  <div class="col-4">
                    <span class="text-muted d-block">تكلفة القطعة</span>
                    <strong class="text-purple">${Calculations.formatCurrency(ps.unitCost)}</strong>
                  </div>
                  <div class="col-4">
                    <span class="text-muted d-block">رأس المال</span>
                    <strong class="text-dark">${Calculations.formatCurrency(ps.totalCostLYD)}</strong>
                  </div>
                  <div class="col-4">
                    <span class="text-muted d-block">المبيعات</span>
                    <strong class="text-pink">${Calculations.formatCurrency(ps.totalSalesRevenue)}</strong>
                  </div>
                  <div class="col-6 border-top pt-1 mt-1">
                    <span class="text-muted d-block">تكلفة المباع COGS</span>
                    <strong>${Calculations.formatCurrency(ps.cogs)}</strong>
                  </div>
                  <div class="col-6 border-top pt-1 mt-1">
                    <span class="text-muted d-block">صافي ربح المنتج</span>
                    <strong class="${pProfitClass}">${Calculations.formatCurrency(ps.netProfitOrLoss)}</strong>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('');
      } else {
        productsSection.style.display = 'none';
      }
    }

    // تفاصيل الإعلانات الممولة
    const adsContainer = document.getElementById('biz-details-ads-section');
    const adsModeBadge = document.getElementById('biz-details-ads-mode-badge');
    const adsPerProdEl = document.getElementById('biz-details-ads-per-product');
    if (biz.enableAds) {
      adsContainer.style.display = 'block';
      document.getElementById('biz-details-ads-budget').textContent = Calculations.formatCurrency(summary.totalAdBudget);
      document.getElementById('biz-details-ads-spent').textContent = Calculations.formatCurrency(summary.adExpensesTotal);

      if (adsModeBadge) {
        if (summary.isMultiProduct) {
          adsModeBadge.textContent = summary.adShareMode === 'separate' ? 'منفصل لكل منتج' : 'مشترك بين جميع المنتجات';
        } else {
          adsModeBadge.textContent = 'مفعّل';
        }
      }

      if (adsPerProdEl) {
        if (summary.isMultiProduct && summary.adShareMode === 'separate') {
          adsPerProdEl.style.setProperty('display', 'flex', 'important');
          adsPerProdEl.innerHTML = summary.productSummaries.map(ps =>
            `<span class="badge bg-light text-dark border px-3 py-2">${ps.name}: <strong class="text-pink">${Calculations.formatCurrency(ps.adCost)}</strong></span>`
          ).join('');
        } else {
          adsPerProdEl.style.setProperty('display', 'none', 'important');
          adsPerProdEl.innerHTML = '';
        }
      }
    } else {
      adsContainer.style.display = 'none';
    }

    // جدول مبيعات البزنس
    const salesTableBody = document.getElementById('biz-details-sales-table-body');
    if (sales.length === 0) {
      salesTableBody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">لم يتم تسجيل أي عملية بيع لهذا البزنس بعد</td></tr>`;
    } else {
      salesTableBody.innerHTML = sales.map(s => {
        const sUnitCost = Calculations.getSaleUnitCost(biz, s);
        const calc = Calculations.calculateSaleItem(s, sUnitCost);
        const prodLabel = s.productName || (productsList[0] ? productsList[0].name : '');
        const prodBadge = summary.isMultiProduct && prodLabel
          ? `<small class="d-block text-purple fw-semibold">${prodLabel}</small>`
          : '';
        const badge = s.paymentStatus === 'unpaid'
          ? '<span class="badge bg-danger-soft text-danger">غير مدفوع</span>'
          : s.paymentStatus === 'partial'
          ? '<span class="badge bg-warning-soft text-warning">جزئي</span>'
          : '<span class="badge bg-success-soft text-success">مكتمل</span>';

        return `
          <tr>
            <td>${s.date}${prodBadge}</td>
            <td><span class="badge bg-pink-soft text-pink">${s.quantity} قطع</span></td>
            <td>${Calculations.formatCurrency(s.unitPrice)}</td>
            <td>${Calculations.formatCurrency(calc.netTotal)}</td>
            <td class="${calc.netProfit >= 0 ? 'text-profit' : 'text-loss'} fw-bold">${Calculations.formatCurrency(calc.netProfit)}</td>
            <td>${badge}</td>
            <td>
              <button class="btn btn-sm btn-outline-danger py-0 px-2 rounded-circle" onclick="Sales.deleteSale('${s.id}')" title="حذف">
                <i class="bi bi-trash"></i>
              </button>
            </td>
          </tr>
        `;
      }).join('');
    }

    // جدول مصروفات البزنس
    const expTableBody = document.getElementById('biz-details-expenses-table-body');
    if (expenses.length === 0) {
      expTableBody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-muted">لا توجد مصاريف إضافية مسجلة</td></tr>`;
    } else {
      expTableBody.innerHTML = expenses.map(e => {
        const catMap = { ads: 'إعلانات', packaging: 'تغليف', shipping: 'شحن', customs: 'جمارك', returns: 'مرتجع', other: 'أخرى' };
        return `
          <tr>
            <td>${e.date}</td>
            <td><span class="badge bg-purple-soft text-purple">${catMap[e.category] || e.category}</span></td>
            <td>${e.description || '-'}</td>
            <td class="fw-bold text-dark">${Calculations.formatCurrency(e.amount)} ${e.currency}</td>
            <td>
              <button class="btn btn-sm btn-outline-danger py-0 px-2 rounded-circle" onclick="Expenses.deleteExpense('${e.id}')" title="حذف">
                <i class="bi bi-trash"></i>
              </button>
            </td>
          </tr>
        `;
      }).join('');
    }

    // تجهيز زر إغلاق البزنس
    const closeBtn = document.getElementById('biz-action-close-btn');
    if (biz.status === 'closed') {
      closeBtn.className = 'btn btn-outline-success rounded-pill';
      closeBtn.innerHTML = '<i class="bi bi-arrow-counterclockwise me-1"></i> إعادة فتح البزنس';
      closeBtn.onclick = () => Businesses.reopenBusiness(businessId);
    } else {
      closeBtn.className = 'btn btn-outline-danger rounded-pill';
      closeBtn.innerHTML = '<i class="bi bi-archive me-1"></i> إغلاق البزنس وأرشفته';
      closeBtn.onclick = () => Businesses.openCloseModal(businessId);
    }

    // تجهيز أزرار الإجراءات
    document.getElementById('biz-action-add-sale').onclick = () => {
      const modal = bootstrap.Modal.getInstance(document.getElementById('businessDetailsModal'));
      if (modal) modal.hide();
      Sales.openAddSaleModal(businessId);
    };

    document.getElementById('biz-action-add-exp').onclick = () => {
      const modal = bootstrap.Modal.getInstance(document.getElementById('businessDetailsModal'));
      if (modal) modal.hide();
      Expenses.openAddExpenseModal(businessId);
    };

    document.getElementById('biz-action-edit-btn').onclick = () => {
      const modal = bootstrap.Modal.getInstance(document.getElementById('businessDetailsModal'));
      if (modal) modal.hide();
      Businesses.openEditForm(businessId);
    };

    const deleteBtn = document.getElementById('biz-action-delete-btn');
    if (deleteBtn) {
      deleteBtn.onclick = () => {
        const modal = bootstrap.Modal.getInstance(document.getElementById('businessDetailsModal'));
        if (modal) modal.hide();
        Businesses.openDeleteModal(businessId);
      };
    }

    const detailsModal = new bootstrap.Modal(document.getElementById('businessDetailsModal'));
    detailsModal.show();
  },

  /**
   * فتح نموذج إضافة/تعديل البزنس
   */
  async openEditForm(businessId = null) {
    const form = document.getElementById('business-form');
    form.reset();
    document.getElementById('form-edit-business-id').value = businessId || '';

    const productsContainer = document.getElementById('biz-products-container');
    if (productsContainer) productsContainer.innerHTML = '';

    const totalExtraContainer = document.getElementById('biz-total-additional-costs-container');
    if (totalExtraContainer) totalExtraContainer.innerHTML = '';
    const totalAddHidden = document.getElementById('biz-total-additional-cost');
    if (totalAddHidden) totalAddHidden.value = '0';
    const totalAddDisplay = document.getElementById('biz-total-additional-total-display');
    if (totalAddDisplay) totalAddDisplay.textContent = Calculations.formatCurrency(0);
    const totalShipCostInp = document.getElementById('biz-total-shipping-cost');
    if (totalShipCostInp) totalShipCostInp.value = '0';

    // تفريغ صورة المنتج ومعاينتها
    const imageUrlInp = document.getElementById('biz-image-url');
    const imageFileInp = document.getElementById('biz-image-file');
    if (imageUrlInp) imageUrlInp.value = '';
    if (imageFileInp) imageFileInp.value = '';
    this.existingImageUrl = '';
    this.hideImagePreview();

    if (businessId) {
      document.getElementById('business-form-title').textContent = 'تعديل بيانات البزنس';
      const biz = await Database.getBusinessById(businessId);
      if (biz) {
        document.getElementById('biz-name-input').value = biz.name || '';
        document.getElementById('biz-location').value = biz.purchaseLocation || 'libya';
        document.getElementById('biz-purchase-date').value = biz.purchaseDate || '';
        document.getElementById('biz-description').value = biz.description || '';

        if (biz.productImage) {
          this.existingImageUrl = biz.productImage;
          if (imageUrlInp) imageUrlInp.value = biz.productImage;
          this.showImagePreview(biz.productImage, 'الصورة الحالية للبزنس');
        }

        const productsList = Calculations.getBusinessProducts(biz);
        if (productsList.length > 0) {
          productsList.forEach(prod => {
            // دمج حقول البزنس القديم إذا لم تكن مخزنة على مستوى المنتج
            const hydrated = {
              ...prod,
              currency: prod.currency || biz.currency || 'LYD',
              costInLYD: prod.costInLYD !== undefined ? prod.costInLYD : (biz.costInLYD || ''),
              costInUSD: prod.costInUSD !== undefined ? prod.costInUSD : (biz.costInUSD || ''),
              exchangeRate: prod.exchangeRate || biz.exchangeRate || '5.20',
              shippingType: prod.shippingType || biz.shippingType || 'sea',
              shippingCurrency: prod.shippingCurrency || biz.shippingCurrency || 'LYD',
              shippingSeaVolume: prod.shippingSeaVolume !== undefined ? prod.shippingSeaVolume : (biz.shippingSeaVolume || ''),
              shippingSeaRate: prod.shippingSeaRate !== undefined ? prod.shippingSeaRate : (biz.shippingSeaRate || ''),
              shippingAirWeight: prod.shippingAirWeight !== undefined ? prod.shippingAirWeight : (biz.shippingAirWeight || ''),
              shippingAirRate: prod.shippingAirRate !== undefined ? prod.shippingAirRate : (biz.shippingAirRate || ''),
              shippingExchangeRate: prod.shippingExchangeRate || biz.shippingExchangeRate || (biz.exchangeRate || '5.20'),
              shippingCost: prod.shippingCost !== undefined ? prod.shippingCost : (biz.shippingCost || 0),
              additionalCosts: Array.isArray(prod.additionalCosts)
                ? prod.additionalCosts
                : (Array.isArray(biz.additionalCosts) ? biz.additionalCosts : (biz.additionalCost ? [{ name: 'تكاليف إضافية', amount: biz.additionalCost }] : []))
            };
            this.addProductSlot(hydrated);
          });
        } else {
          this.addProductSlot();
        }

        const costMode = biz.costMode === 'total' ? 'total' : 'per_product';
        const costModeRadio = document.querySelector(`input[name="biz-cost-mode"][value="${costMode}"]`);
        if (costModeRadio) costModeRadio.checked = true;

        if (costMode === 'total') {
          const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
          setVal('biz-total-currency', biz.currency || 'LYD');
          setVal('biz-total-cost-lyd', biz.costInLYD || '');
          setVal('biz-total-cost-usd', biz.costInUSD || '');
          setVal('biz-total-exchange-rate', biz.exchangeRate || '5.20');
          setVal('biz-total-shipping-type', biz.shippingType || 'sea');
          setVal('biz-total-shipping-currency', biz.shippingCurrency || 'LYD');
          setVal('biz-total-shipping-sea-volume', biz.shippingSeaVolume || '');
          setVal('biz-total-shipping-sea-rate', biz.shippingSeaRate || '');
          setVal('biz-total-shipping-air-weight', biz.shippingAirWeight || '');
          setVal('biz-total-shipping-air-rate', biz.shippingAirRate || '');
          setVal('biz-total-shipping-exchange-rate', biz.shippingExchangeRate || (biz.exchangeRate || '5.20'));
          setVal('biz-total-shipping-cost', biz.shippingCost !== undefined ? biz.shippingCost : 0);

          if (Array.isArray(biz.additionalCosts) && biz.additionalCosts.length > 0) {
            biz.additionalCosts.forEach(item => {
              this.addTotalAdditionalCostRow(item.name || '', item.amount !== undefined ? item.amount : (item.cost || 0));
            });
          } else if (biz.additionalCost && Number(biz.additionalCost) > 0) {
            this.addTotalAdditionalCostRow('تكاليف إضافية', biz.additionalCost);
          }
          this.toggleTotalCurrencyInputs();
          this.toggleTotalShippingInputs();
        }

        // الإعلانات الممولة
        const adsCheck = document.getElementById('biz-enable-ads');
        adsCheck.checked = !!biz.enableAds;
        const shareMode = biz.adShareMode === 'separate' ? 'separate' : 'shared';
        const modeRadio = document.querySelector(`input[name="biz-ad-share-mode"][value="${shareMode}"]`);
        if (modeRadio) modeRadio.checked = true;

        const adCostVal = biz.adCost !== undefined ? biz.adCost : (biz.adBudget || '');
        document.getElementById('biz-ad-cost').value = adCostVal || '';

        this.toggleCostMode();
        this.toggleAdsFields();
        this.updateLiveCostSummary();
      }
    } else {
      document.getElementById('business-form-title').textContent = 'إضافة بزنس جديد';
      document.getElementById('biz-purchase-date').value = new Date().toISOString().split('T')[0];
      const perProdRadio = document.getElementById('biz-cost-mode-per-product');
      if (perProdRadio) perProdRadio.checked = true;
      const sharedRadio = document.getElementById('biz-ad-mode-shared');
      if (sharedRadio) sharedRadio.checked = true;

      this.toggleTotalCurrencyInputs();
      this.toggleTotalShippingInputs();
      this.addProductSlot();
      this.toggleCostMode();
      this.toggleAdsFields();
      this.updateLiveCostSummary();
    }

    App.navigateTo('add-business');
  },

  /**
   * إضافة خانة منتج جديد داخل نموذج البزنس
   */
  addProductSlot(productData = null) {
    const container = document.getElementById('biz-products-container');
    if (!container) return;

    const prodId = (productData && productData.id) ? productData.id : `prod_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const card = document.createElement('div');
    card.className = 'card product-slot-card rounded-4 p-3 p-md-4';
    card.dataset.productId = prodId;
    card.dataset.adCost = (productData && productData.adCost !== undefined) ? productData.adCost : 0;

    card.innerHTML = `
      <div class="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
        <div class="d-flex align-items-center gap-2">
          <span class="badge product-slot-badge rounded-pill px-3 py-1 prod-slot-title">المنتج #1</span>
          <small class="text-muted prod-slot-subtitle"></small>
        </div>
        <button type="button" class="btn btn-sm btn-outline-danger rounded-pill px-3 prod-remove-btn" title="حذف هذا المنتج">
          <i class="bi bi-trash3 me-1"></i> حذف المنتج
        </button>
      </div>

      <div class="row g-3 mb-3">
        <div class="col-md-8">
          <label class="form-label fw-bold text-sm">اسم المنتج <span class="text-danger">*</span></label>
          <input type="text" class="form-control rounded-3 prod-name" placeholder="مثال: طابعة حرارية أو ورق طباعة" required>
        </div>
        <div class="col-md-4">
          <label class="form-label fw-bold text-sm">عدد القطع الإجمالي <span class="text-danger">*</span></label>
          <input type="number" min="1" class="form-control rounded-3 prod-total-units" placeholder="مثال: 50" required>
        </div>
      </div>

      <div class="prod-individual-costs-wrap">
      <!-- تكلفة الشراء -->
      <div class="card border-0 bg-light rounded-4 p-3 mb-3">
        <h6 class="fw-bold text-dark mb-3"><i class="bi bi-bag-check text-pink me-2"></i>تكلفة شراء هذا المنتج:</h6>
        <div class="row g-3">
          <div class="col-md-4">
            <label class="form-label fw-bold text-sm">طريقة وعملة الشراء</label>
            <select class="form-select rounded-3 prod-currency">
              <option value="LYD">بالدينار فقط</option>
              <option value="USD">دولار ودينار</option>
            </select>
          </div>
          <div class="col-md-8 prod-lyd-group">
            <label class="form-label fw-bold text-sm">تكلفة شراء البضاعة (بالدينار الليبي د.ل)</label>
            <input type="number" step="any" min="0" class="form-control rounded-3 prod-cost-lyd" placeholder="0.00">
          </div>
          <div class="col-md-8 prod-usd-group" style="display: none;">
            <div class="row g-2">
              <div class="col-md-6">
                <label class="form-label fw-bold text-sm">التكلفة بالدولار ($)</label>
                <input type="number" step="any" min="0" class="form-control rounded-3 prod-cost-usd" placeholder="0.00">
              </div>
              <div class="col-md-6">
                <label class="form-label fw-bold text-sm">سعر صرف الدولار</label>
                <input type="number" step="0.01" min="0.1" class="form-control rounded-3 prod-exchange-rate" value="5.20">
              </div>
              <div class="col-12">
                <small class="text-pink fw-semibold prod-usd-hint">المعادل بالدينار: 0.00 د.ل</small>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- تكاليف الشحن -->
      <div class="card border-0 bg-light rounded-4 p-3 mb-3">
        <h6 class="fw-bold text-dark mb-3"><i class="bi bi-truck text-purple me-2"></i>تكاليف شحن هذا المنتج:</h6>
        <div class="row g-3">
          <div class="col-md-4">
            <label class="form-label fw-bold text-sm">نوع الشحن</label>
            <select class="form-select rounded-3 prod-shipping-type">
              <option value="sea">شحن بحري 🚢</option>
              <option value="air">شحن جوي ✈️</option>
            </select>
          </div>
          <div class="col-md-4">
            <label class="form-label fw-bold text-sm">عملة حساب الشحن</label>
            <select class="form-select rounded-3 prod-shipping-currency">
              <option value="LYD">بالدينار فقط</option>
              <option value="USD">دولار ودينار</option>
            </select>
          </div>
          <div class="col-md-4 prod-shipping-rate-group" style="display: none;">
            <label class="form-label fw-bold text-sm">سعر صرف الدولار للشحن</label>
            <input type="number" step="0.01" min="0.1" class="form-control rounded-3 prod-shipping-exchange-rate" value="5.20">
          </div>

          <div class="col-12 prod-shipping-sea-group">
            <div class="row g-2">
              <div class="col-md-6">
                <label class="form-label fw-bold text-sm">مساحة الصندوق (CBM)</label>
                <input type="number" step="any" min="0" class="form-control rounded-3 prod-shipping-sea-volume" placeholder="مثال: 0.5">
              </div>
              <div class="col-md-6">
                <label class="form-label fw-bold text-sm prod-shipping-sea-rate-label">سعر المتر المكعب (د.ل)</label>
                <input type="number" step="any" min="0" class="form-control rounded-3 prod-shipping-sea-rate" placeholder="مثال: 250">
              </div>
            </div>
          </div>

          <div class="col-12 prod-shipping-air-group" style="display: none;">
            <div class="row g-2">
              <div class="col-md-6">
                <label class="form-label fw-bold text-sm">وزن الشحنة (kg)</label>
                <input type="number" step="any" min="0" class="form-control rounded-3 prod-shipping-air-weight" placeholder="مثال: 15">
              </div>
              <div class="col-md-6">
                <label class="form-label fw-bold text-sm prod-shipping-air-rate-label">سعر الكيلوغرام (د.ل)</label>
                <input type="number" step="any" min="0" class="form-control rounded-3 prod-shipping-air-rate" placeholder="مثال: 15">
              </div>
            </div>
          </div>

          <div class="col-12">
            <div class="p-2 bg-white rounded-3 border d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div>
                <label class="form-label fw-bold text-sm mb-0">إجمالي تكلفة الشحن (د.ل):</label>
                <small class="text-muted d-block prod-shipping-calc-hint">يحسب تلقائياً أو يدخل يدوياً</small>
              </div>
              <div style="width: 170px;">
                <input type="number" step="any" min="0" class="form-control rounded-3 fw-bold text-pink text-end prod-shipping-cost" value="0">
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- تكاليف إضافية -->
      <div class="card border-0 bg-light rounded-4 p-3 mb-3">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <h6 class="fw-bold text-dark mb-0"><i class="bi bi-plus-square text-pink me-2"></i>تكاليف إضافية للمنتج (اختياري):</h6>
          <button type="button" class="btn btn-sm btn-outline-pink rounded-pill px-3 prod-btn-add-extra">
            <i class="bi bi-plus-circle me-1"></i> إضافة تكلفة
          </button>
        </div>
        <div class="prod-extra-costs-container d-flex flex-column gap-2 mb-2"></div>
        <div class="d-flex justify-content-between align-items-center pt-2 border-top text-sm">
          <span class="text-muted">مجموع الإضافي:</span>
          <strong class="text-pink prod-additional-total-display">0.00 د.ل</strong>
          <input type="hidden" class="prod-additional-cost" value="0">
        </div>
      </div>

      <!-- ملخص تكلفة هذا المنتج -->
      <div class="p-3 bg-white rounded-3 border d-flex flex-wrap justify-content-between align-items-center gap-2 text-sm prod-live-summary-bar">
        <div>
          <span class="text-muted">إجمالي تكلفة المنتج:</span>
          <strong class="text-pink ms-1 prod-live-total-cost">0.00 د.ل</strong>
        </div>
        <div>
          <span class="text-muted">تكلفة القطعة الواحدة:</span>
          <strong class="text-success ms-1 prod-live-unit-cost">0.00 د.ل</strong>
        </div>
      </div>
      </div>
    `;

    container.appendChild(card);

    // تعبئة البيانات إن وجدت
    if (productData) {
      card.querySelector('.prod-name').value = productData.name || '';
      card.querySelector('.prod-total-units').value = productData.totalUnits || '';
      card.querySelector('.prod-currency').value = productData.currency || 'LYD';
      card.querySelector('.prod-cost-lyd').value = productData.costInLYD || '';
      card.querySelector('.prod-cost-usd').value = productData.costInUSD || '';
      card.querySelector('.prod-exchange-rate').value = productData.exchangeRate || '5.20';

      card.querySelector('.prod-shipping-type').value = productData.shippingType || 'sea';
      card.querySelector('.prod-shipping-currency').value = productData.shippingCurrency || 'LYD';
      card.querySelector('.prod-shipping-sea-volume').value = productData.shippingSeaVolume || '';
      card.querySelector('.prod-shipping-sea-rate').value = productData.shippingSeaRate || '';
      card.querySelector('.prod-shipping-air-weight').value = productData.shippingAirWeight || '';
      card.querySelector('.prod-shipping-air-rate').value = productData.shippingAirRate || '';
      card.querySelector('.prod-shipping-exchange-rate').value = productData.shippingExchangeRate || '5.20';
      card.querySelector('.prod-shipping-cost').value = productData.shippingCost !== undefined ? productData.shippingCost : 0;

      if (Array.isArray(productData.additionalCosts) && productData.additionalCosts.length > 0) {
        productData.additionalCosts.forEach(item => {
          this.addAdditionalCostRowToCard(card, item.name || '', item.amount !== undefined ? item.amount : (item.cost || 0));
        });
      }
    }

    // ربط الأحداث داخل البطاقة
    card.querySelector('.prod-remove-btn').addEventListener('click', () => {
      if (container.querySelectorAll('.product-slot-card').length <= 1) return;
      card.remove();
      this.updateProductSlotNumbers();
      this.updateLiveCostSummary();
    });

    card.querySelector('.prod-name').addEventListener('input', () => {
      const val = card.querySelector('.prod-name').value.trim();
      card.querySelector('.prod-slot-subtitle').textContent = val ? `(${val})` : '';
      this.syncSeparateAdInputs();
    });

    card.querySelector('.prod-currency').addEventListener('change', () => this.toggleProductCurrencyInputs(card));
    card.querySelector('.prod-shipping-type').addEventListener('change', () => this.toggleProductShippingInputs(card));
    card.querySelector('.prod-shipping-currency').addEventListener('change', () => this.toggleProductShippingInputs(card));

    [
      '.prod-shipping-sea-volume', '.prod-shipping-sea-rate',
      '.prod-shipping-air-weight', '.prod-shipping-air-rate',
      '.prod-shipping-exchange-rate'
    ].forEach(sel => {
      const el = card.querySelector(sel);
      if (el) {
        el.addEventListener('input', () => this.calculateProductShipping(card));
        el.addEventListener('change', () => this.calculateProductShipping(card));
      }
    });

    ['.prod-total-units', '.prod-cost-lyd', '.prod-cost-usd', '.prod-exchange-rate', '.prod-shipping-cost'].forEach(sel => {
      const el = card.querySelector(sel);
      if (el) {
        el.addEventListener('input', () => this.updateLiveCostSummary());
        el.addEventListener('change', () => this.updateLiveCostSummary());
      }
    });

    card.querySelector('.prod-btn-add-extra').addEventListener('click', () => {
      this.addAdditionalCostRowToCard(card);
    });

    this.toggleProductCurrencyInputs(card);
    this.toggleProductShippingInputs(card);
    this.updateCardAdditionalCosts(card);
    this.updateProductSlotNumbers();
    this.toggleCostMode();
    this.updateLiveCostSummary();
  },

  getCostMode() {
    return document.querySelector('input[name="biz-cost-mode"]:checked')?.value === 'total' ? 'total' : 'per_product';
  },

  toggleCostMode() {
    const mode = this.getCostMode();
    const totalSection = document.getElementById('biz-total-cost-section');
    if (totalSection) totalSection.style.display = mode === 'total' ? 'block' : 'none';

    document.querySelectorAll('#biz-products-container .prod-individual-costs-wrap').forEach(el => {
      el.style.display = mode === 'total' ? 'none' : 'block';
    });

    this.updateLiveCostSummary();
  },

  toggleTotalCurrencyInputs() {
    const currEl = document.getElementById('biz-total-currency');
    if (!currEl) return;
    const isUSD = currEl.value === 'USD';
    const usdGroup = document.getElementById('biz-total-usd-group');
    const lydGroup = document.getElementById('biz-total-lyd-group');
    if (usdGroup) usdGroup.style.display = isUSD ? 'block' : 'none';
    if (lydGroup) lydGroup.style.display = isUSD ? 'none' : 'block';
    this.updateLiveCostSummary();
  },

  toggleTotalShippingInputs() {
    const typeEl = document.getElementById('biz-total-shipping-type');
    const currEl = document.getElementById('biz-total-shipping-currency');
    if (!typeEl || !currEl) return;
    const type = typeEl.value;
    const currency = currEl.value;

    const seaGroup = document.getElementById('biz-total-shipping-sea-group');
    const airGroup = document.getElementById('biz-total-shipping-air-group');
    const rateGroup = document.getElementById('biz-total-shipping-rate-group');
    if (seaGroup) seaGroup.style.display = type === 'air' ? 'none' : 'block';
    if (airGroup) airGroup.style.display = type === 'air' ? 'block' : 'none';
    if (rateGroup) rateGroup.style.display = currency === 'USD' ? 'block' : 'none';

    const currSymbol = currency === 'USD' ? '($)' : '(د.ل)';
    const seaLbl = document.getElementById('biz-total-shipping-sea-rate-label');
    if (seaLbl) seaLbl.textContent = `سعر المتر المكعب ${currSymbol}`;
    const airLbl = document.getElementById('biz-total-shipping-air-rate-label');
    if (airLbl) airLbl.textContent = `سعر الكيلوغرام ${currSymbol}`;
    this.calculateTotalShipping();
  },

  calculateTotalShipping() {
    const type = document.getElementById('biz-total-shipping-type')?.value || 'sea';
    const currency = document.getElementById('biz-total-shipping-currency')?.value || 'LYD';
    const exchangeRate = parseFloat(document.getElementById('biz-total-shipping-exchange-rate')?.value) || 1;
    const hintEl = document.getElementById('biz-total-shipping-calc-hint');

    let baseCost = 0;
    let calcText = '';
    if (type === 'sea') {
      const vol = parseFloat(document.getElementById('biz-total-shipping-sea-volume')?.value) || 0;
      const rate = parseFloat(document.getElementById('biz-total-shipping-sea-rate')?.value) || 0;
      baseCost = vol * rate;
      if (vol > 0 && rate > 0) calcText = `${vol} م³ × ${rate} ${currency === 'USD' ? '$' : 'د.ل'}`;
    } else {
      const weight = parseFloat(document.getElementById('biz-total-shipping-air-weight')?.value) || 0;
      const rate = parseFloat(document.getElementById('biz-total-shipping-air-rate')?.value) || 0;
      baseCost = weight * rate;
      if (weight > 0 && rate > 0) calcText = `${weight} كجم × ${rate} ${currency === 'USD' ? '$' : 'د.ل'}`;
    }

    const totalLYD = currency === 'USD' ? baseCost * exchangeRate : baseCost;
    const shipCostInp = document.getElementById('biz-total-shipping-cost');
    if (calcText) {
      if (currency === 'USD') calcText += ` × ${exchangeRate} = ${totalLYD.toFixed(2)} د.ل`;
      if (hintEl) hintEl.textContent = `الحساب التلقائي: ${calcText}`;
      if (shipCostInp && (baseCost > 0 || !shipCostInp.value || shipCostInp.value === '0')) {
        shipCostInp.value = Number(totalLYD.toFixed(2));
      }
    } else if (hintEl) {
      hintEl.textContent = 'يحسب تلقائياً أو يدخل يدوياً';
    }
    this.updateLiveCostSummary();
  },

  addTotalAdditionalCostRow(name = '', amount = '') {
    const container = document.getElementById('biz-total-additional-costs-container');
    if (!container) return;

    const row = document.createElement('div');
    row.className = 'd-flex align-items-center gap-2 p-2 bg-white rounded-3 border';
    row.innerHTML = `
      <div class="flex-grow-1">
        <input type="text" class="form-control form-control-sm rounded-3 biz-extra-cost-name" placeholder="اسم التكلفة (مثال: تغليف، عمالة)" value="${name || ''}">
      </div>
      <div style="width: 140px;">
        <div class="input-group input-group-sm">
          <input type="number" step="any" min="0" class="form-control rounded-3 biz-extra-cost-amount" placeholder="0.00" value="${amount !== '' ? amount : ''}">
          <span class="input-group-text bg-light border-start-0 text-muted">د.ل</span>
        </div>
      </div>
      <button type="button" class="btn btn-sm btn-outline-danger rounded-circle p-1" style="width: 28px; height: 28px; display: flex; align-items: center; justify-content: center;" title="حذف">
        <i class="bi bi-trash text-xs"></i>
      </button>
    `;

    row.querySelector('button').addEventListener('click', () => {
      row.remove();
      this.updateTotalAdditionalCosts();
    });
    row.querySelector('.biz-extra-cost-amount').addEventListener('input', () => this.updateTotalAdditionalCosts());

    container.appendChild(row);
    this.updateTotalAdditionalCosts();
  },

  updateTotalAdditionalCosts() {
    let total = 0;
    document.querySelectorAll('#biz-total-additional-costs-container .biz-extra-cost-amount').forEach(inp => {
      total += parseFloat(inp.value) || 0;
    });
    const hiddenInp = document.getElementById('biz-total-additional-cost');
    if (hiddenInp) hiddenInp.value = total;
    const displayEl = document.getElementById('biz-total-additional-total-display');
    if (displayEl) displayEl.textContent = Calculations.formatCurrency(total);
    this.updateLiveCostSummary();
  },

  getTotalAdditionalCostsList() {
    const list = [];
    document.querySelectorAll('#biz-total-additional-costs-container > div').forEach(r => {
      const name = r.querySelector('.biz-extra-cost-name')?.value.trim() || '';
      const amount = parseFloat(r.querySelector('.biz-extra-cost-amount')?.value) || 0;
      if (name || amount > 0) list.push({ name: name || 'تكلفة إضافية', amount });
    });
    return list;
  },

  updateProductSlotNumbers() {
    const cards = document.querySelectorAll('#biz-products-container .product-slot-card');
    cards.forEach((card, idx) => {
      const titleEl = card.querySelector('.prod-slot-title');
      if (titleEl) titleEl.textContent = `المنتج #${idx + 1}`;
      const nameVal = card.querySelector('.prod-name') ? card.querySelector('.prod-name').value.trim() : '';
      const subEl = card.querySelector('.prod-slot-subtitle');
      if (subEl) subEl.textContent = nameVal ? `(${nameVal})` : '';
      const rmBtn = card.querySelector('.prod-remove-btn');
      if (rmBtn) rmBtn.style.display = cards.length > 1 ? 'inline-flex' : 'none';
    });
    this.toggleAdsFields();
  },

  toggleProductCurrencyInputs(card) {
    const currency = card.querySelector('.prod-currency').value;
    card.querySelector('.prod-usd-group').style.display = currency === 'USD' ? 'block' : 'none';
    card.querySelector('.prod-lyd-group').style.display = currency === 'USD' ? 'none' : 'block';
    this.updateLiveCostSummary();
  },

  toggleProductShippingInputs(card) {
    const type = card.querySelector('.prod-shipping-type').value;
    const currency = card.querySelector('.prod-shipping-currency').value;
    card.querySelector('.prod-shipping-sea-group').style.display = type === 'air' ? 'none' : 'block';
    card.querySelector('.prod-shipping-air-group').style.display = type === 'air' ? 'block' : 'none';
    const currSymbol = currency === 'USD' ? '($)' : '(د.ل)';
    card.querySelector('.prod-shipping-sea-rate-label').textContent = `سعر المتر المكعب ${currSymbol}`;
    card.querySelector('.prod-shipping-air-rate-label').textContent = `سعر الكيلوغرام ${currSymbol}`;
    card.querySelector('.prod-shipping-rate-group').style.display = currency === 'USD' ? 'block' : 'none';
    this.calculateProductShipping(card);
  },

  calculateProductShipping(card) {
    const type = card.querySelector('.prod-shipping-type').value;
    const currency = card.querySelector('.prod-shipping-currency').value;
    const exchangeRate = parseFloat(card.querySelector('.prod-shipping-exchange-rate').value) || 1;
    const hintEl = card.querySelector('.prod-shipping-calc-hint');

    let baseCost = 0;
    let calcText = '';
    if (type === 'sea') {
      const vol = parseFloat(card.querySelector('.prod-shipping-sea-volume').value) || 0;
      const rate = parseFloat(card.querySelector('.prod-shipping-sea-rate').value) || 0;
      baseCost = vol * rate;
      if (vol > 0 && rate > 0) calcText = `${vol} م³ × ${rate} ${currency === 'USD' ? '$' : 'د.ل'}`;
    } else {
      const weight = parseFloat(card.querySelector('.prod-shipping-air-weight').value) || 0;
      const rate = parseFloat(card.querySelector('.prod-shipping-air-rate').value) || 0;
      baseCost = weight * rate;
      if (weight > 0 && rate > 0) calcText = `${weight} كجم × ${rate} ${currency === 'USD' ? '$' : 'د.ل'}`;
    }

    let totalLYD = currency === 'USD' ? baseCost * exchangeRate : baseCost;
    if (calcText) {
      if (currency === 'USD') calcText += ` × ${exchangeRate} = ${totalLYD.toFixed(2)} د.ل`;
      hintEl.textContent = `الحساب التلقائي: ${calcText}`;
      const shipCostInp = card.querySelector('.prod-shipping-cost');
      if (baseCost > 0 || !shipCostInp.value || shipCostInp.value === '0') {
        shipCostInp.value = Number(totalLYD.toFixed(2));
      }
    } else {
      hintEl.textContent = 'يحسب تلقائياً أو يدخل يدوياً';
    }
    this.updateLiveCostSummary();
  },

  addAdditionalCostRowToCard(card, name = '', amount = '') {
    const container = card.querySelector('.prod-extra-costs-container');
    if (!container) return;

    const row = document.createElement('div');
    row.className = 'd-flex align-items-center gap-2 p-2 bg-white rounded-3 border';
    row.innerHTML = `
      <div class="flex-grow-1">
        <input type="text" class="form-control form-control-sm rounded-3 biz-extra-cost-name" placeholder="اسم التكلفة (مثال: تغليف، عمالة)" value="${name || ''}">
      </div>
      <div style="width: 140px;">
        <div class="input-group input-group-sm">
          <input type="number" step="any" min="0" class="form-control rounded-3 biz-extra-cost-amount" placeholder="0.00" value="${amount !== '' ? amount : ''}">
          <span class="input-group-text bg-light border-start-0 text-muted">د.ل</span>
        </div>
      </div>
      <button type="button" class="btn btn-sm btn-outline-danger rounded-circle p-1" style="width: 28px; height: 28px; display: flex; align-items: center; justify-content: center;" title="حذف">
        <i class="bi bi-trash text-xs"></i>
      </button>
    `;

    row.querySelector('button').addEventListener('click', () => {
      row.remove();
      this.updateCardAdditionalCosts(card);
    });
    row.querySelector('.biz-extra-cost-amount').addEventListener('input', () => this.updateCardAdditionalCosts(card));

    container.appendChild(row);
    this.updateCardAdditionalCosts(card);
  },

  updateCardAdditionalCosts(card) {
    let total = 0;
    card.querySelectorAll('.biz-extra-cost-amount').forEach(inp => {
      total += parseFloat(inp.value) || 0;
    });
    const hiddenInp = card.querySelector('.prod-additional-cost');
    if (hiddenInp) hiddenInp.value = total;
    const displayEl = card.querySelector('.prod-additional-total-display');
    if (displayEl) displayEl.textContent = Calculations.formatCurrency(total);
    this.updateLiveCostSummary();
  },

  getCardAdditionalCostsList(card) {
    const list = [];
    card.querySelectorAll('.prod-extra-costs-container > div').forEach(r => {
      const name = r.querySelector('.biz-extra-cost-name')?.value.trim() || '';
      const amount = parseFloat(r.querySelector('.biz-extra-cost-amount')?.value) || 0;
      if (name || amount > 0) list.push({ name: name || 'تكلفة إضافية', amount });
    });
    return list;
  },

  toggleAdsFields() {
    const enabled = document.getElementById('biz-enable-ads')?.checked;
    const container = document.getElementById('biz-ads-container');
    if (!container) return;
    container.style.display = enabled ? 'block' : 'none';
    if (!enabled) return;

    const cards = document.querySelectorAll('#biz-products-container .product-slot-card');
    const shareWrap = document.getElementById('biz-ads-share-mode-wrap');
    const sharedInputWrap = document.getElementById('biz-ads-shared-input-wrap');
    const separateWrap = document.getElementById('biz-ads-separate-inputs-wrap');

    if (shareWrap) {
      shareWrap.style.display = cards.length > 1 ? 'block' : 'none';
    }

    const mode = cards.length > 1
      ? (document.querySelector('input[name="biz-ad-share-mode"]:checked')?.value || 'shared')
      : 'shared';

    if (mode === 'separate' && cards.length > 1) {
      if (sharedInputWrap) sharedInputWrap.style.display = 'none';
      if (separateWrap) separateWrap.style.display = 'flex';
      this.syncSeparateAdInputs();
    } else {
      if (sharedInputWrap) sharedInputWrap.style.display = 'flex';
      if (separateWrap) separateWrap.style.display = 'none';
    }
  },

  syncSeparateAdInputs() {
    const separateWrap = document.getElementById('biz-ads-separate-inputs-wrap');
    if (!separateWrap) return;

    // حفظ القيم الحالية في البطاقات قبل إعادة الرسم
    separateWrap.querySelectorAll('.prod-separate-ad-input').forEach(inp => {
      const pid = inp.dataset.productId;
      const card = document.querySelector(`.product-slot-card[data-product-id="${pid}"]`);
      if (card) card.dataset.adCost = inp.value || 0;
    });

    const cards = document.querySelectorAll('#biz-products-container .product-slot-card');
    separateWrap.innerHTML = Array.from(cards).map((card, idx) => {
      const pid = card.dataset.productId;
      const name = card.querySelector('.prod-name')?.value.trim() || `المنتج #${idx + 1}`;
      const val = card.dataset.adCost || '';
      return `
        <div class="col-md-6">
          <label class="form-label fw-bold text-sm">إعلان: ${name} (د.ل)</label>
          <input type="number" step="any" min="0" class="form-control rounded-3 prod-separate-ad-input" data-product-id="${pid}" placeholder="0.00" value="${val && val !== '0' ? val : ''}">
        </div>
      `;
    }).join('');

    separateWrap.querySelectorAll('.prod-separate-ad-input').forEach(inp => {
      inp.addEventListener('input', () => {
        const card = document.querySelector(`.product-slot-card[data-product-id="${inp.dataset.productId}"]`);
        if (card) card.dataset.adCost = inp.value || 0;
      });
    });
  },

  /**
   * حساب الملخص الحي للتكلفة لجميع المنتجات قبل الحفظ
   */
  updateLiveCostSummary() {
    const cards = document.querySelectorAll('#biz-products-container .product-slot-card');
    const costMode = this.getCostMode();
    let totalBase = 0;
    let totalShipping = 0;
    let totalAdditional = 0;
    let totalCostLYD = 0;
    let totalUnits = 0;

    if (costMode === 'total') {
      cards.forEach(card => {
        totalUnits += parseInt(card.querySelector('.prod-total-units').value, 10) || 0;
      });

      const currency = document.getElementById('biz-total-currency')?.value || 'LYD';
      const costInLYD = document.getElementById('biz-total-cost-lyd')?.value || 0;
      const costInUSD = document.getElementById('biz-total-cost-usd')?.value || 0;
      const exchangeRate = document.getElementById('biz-total-exchange-rate')?.value || 1;
      const shippingCost = document.getElementById('biz-total-shipping-cost')?.value || 0;
      const additionalCost = document.getElementById('biz-total-additional-cost')?.value || 0;

      const usdHint = document.getElementById('biz-total-usd-hint');
      if (usdHint && currency === 'USD') {
        const uVal = parseFloat(costInUSD) || 0;
        const rVal = parseFloat(exchangeRate) || 1;
        usdHint.textContent = `المعادل بالدينار: ${(uVal * rVal).toFixed(2)} د.ل`;
      }

      const breakdown = Calculations.calculateTotalInitialCost({
        currency, costInLYD, costInUSD, exchangeRate, shippingCost, customsCost: 0, additionalCost
      });
      totalBase = breakdown.baseInventoryCostLYD;
      totalShipping = breakdown.shippingCost;
      totalAdditional = breakdown.additionalCost;
      totalCostLYD = breakdown.totalCostLYD;
    } else {
      cards.forEach(card => {
        const currency = card.querySelector('.prod-currency').value;
        const costInLYD = card.querySelector('.prod-cost-lyd').value;
        const costInUSD = card.querySelector('.prod-cost-usd').value;
        const exchangeRate = card.querySelector('.prod-exchange-rate').value;
        const shippingCost = card.querySelector('.prod-shipping-cost').value;
        const additionalCost = card.querySelector('.prod-additional-cost')?.value || 0;
        const units = parseInt(card.querySelector('.prod-total-units').value, 10) || 0;

        const usdHint = card.querySelector('.prod-usd-hint');
        if (usdHint && currency === 'USD') {
          const uVal = parseFloat(costInUSD) || 0;
          const rVal = parseFloat(exchangeRate) || 1;
          usdHint.textContent = `المعادل بالدينار: ${(uVal * rVal).toFixed(2)} د.ل`;
        }

        const breakdown = Calculations.calculateTotalInitialCost({
          currency, costInLYD, costInUSD, exchangeRate, shippingCost, customsCost: 0, additionalCost
        });
        const unitCost = Calculations.calculateUnitCost(breakdown.totalCostLYD, units);

        const cardTotalEl = card.querySelector('.prod-live-total-cost');
        if (cardTotalEl) cardTotalEl.textContent = Calculations.formatCurrency(breakdown.totalCostLYD);
        const cardUnitEl = card.querySelector('.prod-live-unit-cost');
        if (cardUnitEl) cardUnitEl.textContent = Calculations.formatCurrency(unitCost);

        totalBase += breakdown.baseInventoryCostLYD;
        totalShipping += breakdown.shippingCost;
        totalAdditional += breakdown.additionalCost;
        totalCostLYD += breakdown.totalCostLYD;
        totalUnits += units;
      });
    }

    const avgUnitCost = Calculations.calculateUnitCost(totalCostLYD, totalUnits);

    const baseEl = document.getElementById('live-summary-base-cost');
    if (baseEl) baseEl.textContent = Calculations.formatCurrency(totalBase);
    const shipEl = document.getElementById('live-summary-shipping');
    if (shipEl) shipEl.textContent = Calculations.formatCurrency(totalShipping);
    const addEl = document.getElementById('live-summary-additional');
    if (addEl) addEl.textContent = Calculations.formatCurrency(totalAdditional);
    const totalEl = document.getElementById('live-summary-total-cost');
    if (totalEl) totalEl.textContent = Calculations.formatCurrency(totalCostLYD);
    const unitEl = document.getElementById('live-summary-unit-cost');
    if (unitEl) unitEl.textContent = Calculations.formatCurrency(avgUnitCost);
    const unitsEl = document.getElementById('live-summary-units');
    if (unitsEl) unitsEl.textContent = `${totalUnits} قطعة`;

    return {
      costBreakdown: {
        baseInventoryCostLYD: Number(totalBase.toFixed(2)),
        shippingCost: Number(totalShipping.toFixed(2)),
        additionalCost: Number(totalAdditional.toFixed(2)),
        totalCostLYD: Number(totalCostLYD.toFixed(2))
      },
      unitCost: avgUnitCost,
      totalUnits
    };
  },

  /**
   * حفظ البزنس (مع جميع المنتجات وإعداد الإعلان المشترك أو المنفصل)
   */
  async handleSaveBusiness(e) {
    e.preventDefault();
    const saveBtn = document.getElementById('biz-submit-btn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> جارِ الحفظ...';

    try {
      const existingId = document.getElementById('form-edit-business-id').value;
      const { costBreakdown, unitCost, totalUnits } = this.updateLiveCostSummary();

      // معالجة صورة المنتج
      const imageFileInput = document.getElementById('biz-image-file');
      const imageUrlInput = document.getElementById('biz-image-url');
      let enteredUrl = imageUrlInput ? imageUrlInput.value.trim() : '';
      if (enteredUrl) enteredUrl = this.normalizeImageUrl(enteredUrl);
      let imageUrl = '';

      if (imageFileInput && imageFileInput.files && imageFileInput.files[0]) {
        const uploaded = await Database.uploadImage(imageFileInput.files[0]);
        imageUrl = uploaded || '';
      } else if (enteredUrl) {
        imageUrl = enteredUrl;
      } else if (this.existingImageUrl) {
        imageUrl = this.existingImageUrl;
      } else if (existingId) {
        const old = await Database.getBusinessById(existingId);
        if (old && old.productImage) imageUrl = old.productImage;
      }
      imageUrl = (typeof imageUrl === 'string') ? imageUrl.trim() : '';

      const enableAds = document.getElementById('biz-enable-ads').checked;
      const costMode = this.getCostMode();
      const cards = document.querySelectorAll('#biz-products-container .product-slot-card');
      const adShareMode = (enableAds && cards.length > 1)
        ? (document.querySelector('input[name="biz-ad-share-mode"]:checked')?.value || 'shared')
        : 'shared';

      // تجميع بيانات كل منتج منفصلاً أو وفق التكلفة الكلية
      const products = Array.from(cards).map((card, idx) => {
        const pid = card.dataset.productId || `prod_${idx + 1}`;
        const name = card.querySelector('.prod-name').value.trim();
        const pUnits = parseInt(card.querySelector('.prod-total-units').value, 10) || 0;

        let pAdCost = 0;
        if (enableAds && adShareMode === 'separate') {
          const sepInp = document.querySelector(`.prod-separate-ad-input[data-product-id="${pid}"]`);
          pAdCost = sepInp ? (parseFloat(sepInp.value) || 0) : (parseFloat(card.dataset.adCost) || 0);
        }

        if (costMode === 'total') {
          return {
            id: pid,
            name,
            totalUnits: pUnits,
            totalCostLYD: Number((pUnits * unitCost).toFixed(2)),
            unitCost,
            adCost: pAdCost
          };
        }

        const currency = card.querySelector('.prod-currency').value;
        const costInLYD = parseFloat(card.querySelector('.prod-cost-lyd').value) || 0;
        const costInUSD = parseFloat(card.querySelector('.prod-cost-usd').value) || 0;
        const exchangeRate = parseFloat(card.querySelector('.prod-exchange-rate').value) || 1;
        const shippingType = card.querySelector('.prod-shipping-type').value;
        const shippingCurrency = card.querySelector('.prod-shipping-currency').value;
        const shippingSeaVolume = parseFloat(card.querySelector('.prod-shipping-sea-volume').value) || 0;
        const shippingSeaRate = parseFloat(card.querySelector('.prod-shipping-sea-rate').value) || 0;
        const shippingAirWeight = parseFloat(card.querySelector('.prod-shipping-air-weight').value) || 0;
        const shippingAirRate = parseFloat(card.querySelector('.prod-shipping-air-rate').value) || 0;
        const shippingExchangeRate = parseFloat(card.querySelector('.prod-shipping-exchange-rate').value) || 1;
        const shippingCost = parseFloat(card.querySelector('.prod-shipping-cost').value) || 0;
        const additionalCosts = this.getCardAdditionalCostsList(card);
        const additionalCost = parseFloat(card.querySelector('.prod-additional-cost').value) || 0;

        const breakdown = Calculations.calculateTotalInitialCost({
          currency, costInLYD, costInUSD, exchangeRate, shippingCost, customsCost: 0, additionalCost
        });
        const pUnitCost = Calculations.calculateUnitCost(breakdown.totalCostLYD, pUnits);

        return {
          id: pid,
          name,
          totalUnits: pUnits,
          currency,
          costInLYD,
          costInUSD,
          exchangeRate,
          shippingType,
          shippingCurrency,
          shippingSeaVolume,
          shippingSeaRate,
          shippingAirWeight,
          shippingAirRate,
          shippingExchangeRate,
          shippingCost,
          additionalCosts,
          additionalCost,
          totalCostLYD: breakdown.totalCostLYD,
          unitCost: pUnitCost,
          adCost: pAdCost
        };
      });

      const totalAdCost = enableAds
        ? (adShareMode === 'separate'
            ? products.reduce((s, p) => s + (p.adCost || 0), 0)
            : (parseFloat(document.getElementById('biz-ad-cost').value) || 0))
        : 0;

      const firstProd = products[0] || {};
      const businessData = {
        name: document.getElementById('biz-name-input').value.trim(),
        productName: products.map(p => p.name).filter(Boolean).join(' + '),
        costMode,
        products,
        purchaseLocation: document.getElementById('biz-location').value,
        purchaseDate: document.getElementById('biz-purchase-date').value,
        totalUnits,
        description: document.getElementById('biz-description').value.trim(),
        productImage: imageUrl,

        // حقول توافقية على مستوى البزنس
        currency: costMode === 'total' ? (document.getElementById('biz-total-currency')?.value || 'LYD') : (firstProd.currency || 'LYD'),
        costInLYD: costMode === 'total' ? (parseFloat(document.getElementById('biz-total-cost-lyd')?.value) || 0) : costBreakdown.baseInventoryCostLYD,
        costInUSD: costMode === 'total' ? (parseFloat(document.getElementById('biz-total-cost-usd')?.value) || 0) : (firstProd.costInUSD || 0),
        exchangeRate: costMode === 'total' ? (parseFloat(document.getElementById('biz-total-exchange-rate')?.value) || 1) : (firstProd.exchangeRate || 1),
        shippingType: costMode === 'total' ? (document.getElementById('biz-total-shipping-type')?.value || 'sea') : (firstProd.shippingType || 'sea'),
        shippingCurrency: costMode === 'total' ? (document.getElementById('biz-total-shipping-currency')?.value || 'LYD') : (firstProd.shippingCurrency || 'LYD'),
        shippingSeaVolume: costMode === 'total' ? (parseFloat(document.getElementById('biz-total-shipping-sea-volume')?.value) || 0) : (firstProd.shippingSeaVolume || 0),
        shippingSeaRate: costMode === 'total' ? (parseFloat(document.getElementById('biz-total-shipping-sea-rate')?.value) || 0) : (firstProd.shippingSeaRate || 0),
        shippingAirWeight: costMode === 'total' ? (parseFloat(document.getElementById('biz-total-shipping-air-weight')?.value) || 0) : (firstProd.shippingAirWeight || 0),
        shippingAirRate: costMode === 'total' ? (parseFloat(document.getElementById('biz-total-shipping-air-rate')?.value) || 0) : (firstProd.shippingAirRate || 0),
        shippingExchangeRate: costMode === 'total' ? (parseFloat(document.getElementById('biz-total-shipping-exchange-rate')?.value) || 1) : (firstProd.shippingExchangeRate || 1),
        shippingCost: costBreakdown.shippingCost,
        customsCost: 0,
        additionalCosts: costMode === 'total' ? this.getTotalAdditionalCostsList() : [],
        additionalCost: costBreakdown.additionalCost,
        totalCostLYD: costBreakdown.totalCostLYD,
        unitCost,

        // الإعلانات الممولة
        enableAds,
        adShareMode,
        adCost: Number(totalAdCost.toFixed(2)),
        adBudget: Number(totalAdCost.toFixed(2)),
        adCurrency: 'LYD',
        adSpent: 0
      };

      const saveRes = await Database.saveBusiness(businessData, existingId || null);

      if (saveRes && saveRes.savedToCloud) {
        App.showToast(existingId ? 'تم تحديث بيانات البزنس ومزامنته سحابياً بنجاح! ☁️' : 'تم حفظ البزنس في قاعدة البيانات السحابية بنجاح! ☁️', 'success');
      } else {
        const reason = (saveRes && saveRes.cloudError) ? ` (${saveRes.cloudError})` : '';
        App.showToast(`⚠️ تم الحفظ محلياً في هذا المتصفح فقط! لم يتم الرفع للسحابة${reason}`, 'warning');
      }
      
      if (typeof App.updateCloudSyncBadge === 'function') {
        App.updateCloudSyncBadge();
      }

      App.navigateTo('active-businesses');
    } catch (err) {
      console.error(err);
      App.showToast('حدث خطأ أثناء حفظ البزنس. يرجى المحاولة ثانية.', 'error');
    } finally {
      saveBtn.disabled = false;
      saveBtn.innerHTML = '<i class="bi bi-check-circle me-1"></i> حفظ وتثبيت البزنس';
    }
  },

  /**
   * نافذة إغلاق البزنس
   */
  async openCloseModal(businessId) {
    const biz = await Database.getBusinessById(businessId);
    if (!biz) return;

    const sales = await Database.getAllSales(businessId);
    const expenses = await Database.getAllExpenses(businessId);
    const summary = Calculations.calculateBusinessSummary(biz, sales, expenses);

    document.getElementById('close-modal-biz-name').textContent = biz.name;
    document.getElementById('close-modal-remaining-units').textContent = `${summary.remainingUnits} قطعة`;
    document.getElementById('close-modal-remaining-val').textContent = Calculations.formatCurrency(summary.remainingStockValue);
    document.getElementById('close-modal-net-profit').textContent = Calculations.formatCurrency(summary.netProfitOrLoss);
    document.getElementById('close-modal-net-profit').className = summary.isProfit ? 'fw-bold text-profit' : 'fw-bold text-loss';

    document.getElementById('confirm-close-biz-btn').onclick = async () => {
      const notes = document.getElementById('close-modal-notes').value.trim();
      await Database.updateBusinessStatus(businessId, 'closed', notes);
      
      const modal = bootstrap.Modal.getInstance(document.getElementById('closeBusinessModal'));
      if (modal) modal.hide();
      
      const detailsModal = bootstrap.Modal.getInstance(document.getElementById('businessDetailsModal'));
      if (detailsModal) detailsModal.hide();

      App.showToast('تم إغلاق البزنس ونقله إلى الأرشيف بنجاح.', 'success');
      App.navigateTo('archive');
    };

    const modal = new bootstrap.Modal(document.getElementById('closeBusinessModal'));
    modal.show();
  },

  async reopenBusiness(businessId) {
    if (confirm('هل ترغبين بالتأكيد في إعادة فتح هذا البزنس ونقله إلى البزنسات النشطة؟')) {
      await Database.updateBusinessStatus(businessId, 'active');
      const detailsModal = bootstrap.Modal.getInstance(document.getElementById('businessDetailsModal'));
      if (detailsModal) detailsModal.hide();
      App.showToast('تمت إعادة فتح البزنس بنجاح!', 'success');
      App.navigateTo('active-businesses');
    }
  },

  /**
   * فتح نافذة تأكيد حذف البزنس نهائياً مع إحصائيات عملياته
   */
  async openDeleteModal(businessId) {
    const targetId = businessId || this.currentViewingBusinessId;
    if (!targetId) return;

    // جلب بيانات البزنس فوراً لتفادي التأخير
    let biz = null;
    try {
      const all = await Database.getAllBusinesses();
      biz = all.find(b => b.id === targetId);
    } catch (e) {
      console.warn('Failed to find business from local list', e);
    }

    const bizName = biz ? biz.name : 'هذا البزنس';
    const prodName = biz && biz.productName ? ` (${biz.productName})` : '';

    const nameEl = document.getElementById('delete-modal-biz-name');
    const salesEl = document.getElementById('delete-modal-sales-count');
    const expEl = document.getElementById('delete-modal-expenses-count');
    const confirmBtn = document.getElementById('confirm-delete-biz-btn');

    if (nameEl) nameEl.textContent = `${bizName}${prodName}`;
    if (salesEl) salesEl.textContent = 'جارِ الحساب...';
    if (expEl) expEl.textContent = 'جارِ الحساب...';

    // تحميل الإحصائيات في الخلفية دون تأخير فتح النافذة
    Database.getAllSales(targetId).then(sales => {
      if (salesEl) salesEl.textContent = `${sales.length} عملية بيع`;
    }).catch(() => {
      if (salesEl) salesEl.textContent = '0 عملية بيع';
    });

    Database.getAllExpenses(targetId).then(expenses => {
      if (expEl) expEl.textContent = `${expenses.length} مصروف`;
    }).catch(() => {
      if (expEl) expEl.textContent = '0 مصروف';
    });

    if (confirmBtn) {
      confirmBtn.disabled = false;
      confirmBtn.innerHTML = '<i class="bi bi-trash3 me-1"></i> حذف البزنس نهائياً';

      confirmBtn.onclick = async () => {
        confirmBtn.disabled = true;
        confirmBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> جارِ الحذف...';

        try {
          const res = await Database.deleteBusiness(targetId);
          
          const deleteModal = bootstrap.Modal.getInstance(document.getElementById('deleteBusinessModal'));
          if (deleteModal) deleteModal.hide();

          const detailsModal = bootstrap.Modal.getInstance(document.getElementById('businessDetailsModal'));
          if (detailsModal) detailsModal.hide();

          // تنظيف أي طبقات تعتيم متبقية
          document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
          document.body.classList.remove('modal-open');

          App.showToast(`تم حذف البزنس "${bizName}" وجميع عملياته بنجاح.`, 'success');
          App.refreshCurrentView();
        } catch (err) {
          console.error('Delete business error:', err);
          App.showToast('حدث خطأ أثناء محاولة حذف البزنس.', 'error');
          confirmBtn.disabled = false;
          confirmBtn.innerHTML = '<i class="bi bi-trash3 me-1"></i> حذف البزنس نهائياً';
        }
      };
    }

    const showModalNow = () => {
      const modalEl = document.getElementById('deleteBusinessModal');
      if (modalEl) {
        // إزالة أي backdrop قديم عالق
        document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
      } else {
        // Fallback في حال عدم توفر المودال
        Businesses.deleteBusinessDirect(targetId, bizName);
      }
    };

    // إذا كانت نافذة التفاصيل مفتوحة، ننتظر إغلاقها تماماً لتجنب تعارض الـ Backdrops في Bootstrap
    const detailsModalEl = document.getElementById('businessDetailsModal');
    const detailsInstance = detailsModalEl ? bootstrap.Modal.getInstance(detailsModalEl) : null;
    if (detailsInstance && detailsModalEl.classList.contains('show')) {
      detailsModalEl.addEventListener('hidden.bs.modal', showModalNow, { once: true });
      detailsInstance.hide();
    } else {
      showModalNow();
    }
  },

  /**
   * حذف مباشر كخيار احتياطي موثوق 100%
   */
  async deleteBusinessDirect(businessId, businessName = '') {
    const nameStr = businessName ? ` "${businessName}"` : '';
    if (!confirm(`⚠️ تأكيد الحذف النهائي:\nهل ترغبين بالتأكيد في حذف البزنس${nameStr} نهائياً؟\nسيتم حذف جميع سجلات المبيعات والمصروفات المرتبطة به فوراً ولا يمكن التراجع.`)) {
      return;
    }
    try {
      await Database.deleteBusiness(businessId);
      const detailsModal = bootstrap.Modal.getInstance(document.getElementById('businessDetailsModal'));
      if (detailsModal) detailsModal.hide();
      App.showToast('تم حذف البزنس بنجاح!', 'success');
      App.refreshCurrentView();
    } catch (e) {
      App.showToast('فشل حذف البزنس: ' + e.message, 'error');
    }
  }
};

Businesses.deleteBusiness = Businesses.openDeleteModal;

window.Businesses = Businesses;
