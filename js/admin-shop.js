/*
 * 백오피스: 탭 전환, 상품 관리, 주문 관리
 * (회원 관리는 js/admin.js 에 있습니다. auth.js, site.js 가 먼저 불러와져 있어야 합니다.)
 * 모든 권한 확인은 데이터베이스가 합니다. 이 파일은 화면만 담당합니다.
 */
(function () {
  "use strict";

  /* ======================= 공통 도구 ======================= */

  function showMessage(box, message, isSuccess) {
    box.textContent = message;
    box.className = "result " + (isSuccess ? "success" : "failure");
  }

  function clearMessage(box) {
    box.textContent = "";
    box.className = "result";
  }

  function showFieldError(input, box, message) {
    box.textContent = message;
    box.hidden = false;
    input.setAttribute("aria-invalid", "true");
  }

  function clearFieldErrors(pairs) {
    pairs.forEach(function (pair) {
      pair[0].removeAttribute("aria-invalid");
      pair[1].textContent = "";
      pair[1].hidden = true;
    });
  }

  /* 관리자 로그인 정보로 요청 보내기 (로그인 만료 시 화면이 튕기지 않게 처리) */
  function request(path, options) {
    var settings = options || {};
    settings.allowAnonymous = true;
    return Auth.api(path, settings);
  }

  function failText(response) {
    var data = response.data || {};
    if (response.status === 401 || response.status === 403 || data.code === "42501") {
      return "관리자 권한이 없거나 로그인이 만료되었어요. 페이지를 새로고침해서 다시 로그인해 주세요.";
    }
    if (data.code === "P0001" && data.message) {
      return data.message;
    }
    if (data.code === "PGRST202" || data.code === "42P01" || response.status === 404) {
      return "쇼핑몰 기능이 아직 설치되지 않았어요. (SQL 4번을 실행했는지 확인해 주세요)";
    }
    return "요청에 실패했어요.";
  }

  function createCell(text, className) {
    var cell = document.createElement("td");
    if (className) {
      cell.className = className;
    }
    cell.textContent = text;
    return cell;
  }

  function createMiniButton(label, ariaLabel, className, handler) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "mini-button " + className;
    button.textContent = label;
    button.setAttribute("aria-label", ariaLabel);
    button.addEventListener("click", handler);
    return button;
  }

  /* ======================= 탭 ======================= */

  var tabs = [
    { button: document.getElementById("tab-members-btn"), panel: document.getElementById("tab-members"), onShow: null },
    { button: document.getElementById("tab-products-btn"), panel: document.getElementById("tab-products"), onShow: function () { loadProducts(); } },
    { button: document.getElementById("tab-orders-btn"), panel: document.getElementById("tab-orders"), onShow: function () { loadOrders(); } }
  ];

  function selectTab(index, moveFocus) {
    tabs.forEach(function (tab, i) {
      var isSelected = i === index;
      tab.button.setAttribute("aria-selected", String(isSelected));
      tab.button.tabIndex = isSelected ? 0 : -1;
      tab.panel.hidden = !isSelected;
    });
    if (moveFocus) {
      tabs[index].button.focus();
    }
    if (tabs[index].onShow) {
      tabs[index].onShow();
    }
  }

  tabs.forEach(function (tab, index) {
    tab.button.addEventListener("click", function () {
      selectTab(index, false);
    });
    /* 화살표 키로 탭 이동 (접근성) */
    tab.button.addEventListener("keydown", function (event) {
      var next = null;
      if (event.key === "ArrowRight") { next = (index + 1) % tabs.length; }
      if (event.key === "ArrowLeft") { next = (index + tabs.length - 1) % tabs.length; }
      if (event.key === "Home") { next = 0; }
      if (event.key === "End") { next = tabs.length - 1; }
      if (next !== null) {
        event.preventDefault();
        selectTab(next, true);
      }
    });
  });

  /* ======================= 상품 관리 ======================= */

  var productRows = document.getElementById("product-rows");
  var productSummary = document.getElementById("product-summary");
  var productResult = document.getElementById("product-result");
  var productAddButton = document.getElementById("product-add-button");
  var productFormSection = document.getElementById("product-form-section");
  var productFormTitle = document.getElementById("product-form-title");
  var productForm = document.getElementById("product-form");
  var nameInput = document.getElementById("product-name-input");
  var priceInput = document.getElementById("product-price-input");
  var stockInput = document.getElementById("product-stock-input");
  var emojiInput = document.getElementById("product-emoji-input");
  var imageInput = document.getElementById("product-image-input");
  var descInput = document.getElementById("product-desc-input");
  var activeInput = document.getElementById("product-active-input");
  var productCancelButton = document.getElementById("product-cancel-button");
  var productSaveButton = document.getElementById("product-save-button");

  var productFieldPairs = [
    [nameInput, document.getElementById("product-name-error")],
    [priceInput, document.getElementById("product-price-error")],
    [stockInput, document.getElementById("product-stock-error")],
    [emojiInput, document.getElementById("product-emoji-error")],
    [imageInput, document.getElementById("product-image-error")],
    [descInput, document.getElementById("product-desc-error")]
  ];

  var editingProductId = null;   /* null 이면 "추가", 값이 있으면 "수정" */

  function closeProductForm() {
    productFormSection.hidden = true;
    editingProductId = null;
    productForm.reset();
    activeInput.checked = true;
    clearFieldErrors(productFieldPairs);
  }

  function openProductForm(product) {
    clearMessage(productResult);
    clearFieldErrors(productFieldPairs);
    productForm.reset();
    productFormSection.hidden = false;

    if (product) {
      editingProductId = product.id;
      productFormTitle.textContent = "상품 수정";
      nameInput.value = product.name;
      priceInput.value = String(product.price);
      stockInput.value = String(product.stock);
      emojiInput.value = product.emoji;
      imageInput.value = product.image_url || "";
      descInput.value = product.description || "";
      activeInput.checked = product.is_active;
    } else {
      editingProductId = null;
      productFormTitle.textContent = "상품 추가";
      emojiInput.value = "🎁";
      stockInput.value = "10";
      activeInput.checked = true;
    }
    nameInput.focus();
    productFormSection.scrollIntoView({ block: "nearest" });
  }

  function renderProducts(products) {
    productRows.textContent = "";
    var activeCount = products.filter(function (p) { return p.is_active; }).length;
    productSummary.textContent = "전체 상품 " + products.length + "개 (판매 중 " + activeCount + "개)";

    products.forEach(function (product) {
      var row = document.createElement("tr");

      var itemCell = document.createElement("td");
      itemCell.className = "col-item";
      var wrap = document.createElement("div");
      wrap.className = "cart-item";
      wrap.appendChild(Site.createVisual(product, "small"));
      var name = document.createElement("span");
      name.textContent = product.name;
      wrap.appendChild(name);
      itemCell.appendChild(wrap);
      row.appendChild(itemCell);

      row.appendChild(createCell(Site.formatPrice(product.price), "col-price"));

      var stockCell = createCell(String(product.stock), "col-stock");
      if (product.stock < 1) {
        stockCell.classList.add("zero");
        stockCell.textContent = "0 (품절)";
      }
      row.appendChild(stockCell);

      var stateCell = document.createElement("td");
      stateCell.className = "col-state";
      var badge = document.createElement("span");
      badge.className = "state-badge " + (product.is_active ? "on" : "off");
      badge.textContent = product.is_active ? "판매중" : "판매중지";
      stateCell.appendChild(badge);
      row.appendChild(stateCell);

      var manageCell = document.createElement("td");
      manageCell.className = "col-manage";
      manageCell.appendChild(createMiniButton("수정", product.name + " 수정", "edit",
        function () { openProductForm(product); }));
      manageCell.appendChild(createMiniButton(product.is_active ? "중지" : "재개",
        product.name + (product.is_active ? " 판매 중지" : " 판매 재개"), "toggle",
        function () { toggleProduct(product); }));
      manageCell.appendChild(createMiniButton("삭제", product.name + " 삭제", "delete",
        function () { deleteProduct(product); }));
      row.appendChild(manageCell);

      productRows.appendChild(row);
    });
  }

  function loadProducts() {
    request("/rest/v1/products?select=*&order=id.asc&limit=300").then(function (response) {
      if (response.ok) {
        renderProducts(response.data);
      } else {
        showMessage(productResult, failText(response), false);
      }
    }).catch(function () {
      showMessage(productResult, "서버에 연결하지 못했어요.", false);
    });
  }

  function toggleProduct(product) {
    clearMessage(productResult);
    request("/rest/v1/products?id=eq." + product.id, {
      method: "PATCH",
      prefer: "return=minimal",
      body: { is_active: !product.is_active }
    }).then(function (response) {
      if (response.ok) {
        showMessage(productResult, product.name + (product.is_active ? " 판매를 중지했어요." : " 판매를 다시 시작했어요."), true);
        loadProducts();
      } else {
        showMessage(productResult, failText(response), false);
      }
      productResult.focus();
    }).catch(function () {
      showMessage(productResult, "서버에 연결하지 못했어요.", false);
    });
  }

  function deleteProduct(product) {
    var question = "'" + product.name + "' 상품을 삭제할까요?\n" +
                   "삭제하면 되돌릴 수 없어요. (지난 주문 기록에는 이름과 가격이 그대로 남아요)\n" +
                   "잠시 숨기고 싶다면 삭제 대신 '중지'를 사용하세요.";
    if (!window.confirm(question)) {
      return;
    }
    clearMessage(productResult);
    request("/rest/v1/products?id=eq." + product.id, {
      method: "DELETE",
      prefer: "return=minimal"
    }).then(function (response) {
      if (response.ok) {
        showMessage(productResult, "상품을 삭제했어요.", true);
        loadProducts();
      } else {
        showMessage(productResult, failText(response), false);
      }
      productResult.focus();
    }).catch(function () {
      showMessage(productResult, "서버에 연결하지 못했어요.", false);
    });
  }

  productAddButton.addEventListener("click", function () {
    openProductForm(null);
  });

  productCancelButton.addEventListener("click", function () {
    closeProductForm();
    productAddButton.focus();
  });

  /* 숫자 칸 읽기: 정수가 아니면 NaN */
  function readInteger(input) {
    return /^-?[0-9]+$/.test(input.value.trim()) ? parseInt(input.value.trim(), 10) : NaN;
  }

  productForm.addEventListener("submit", function (event) {
    event.preventDefault();
    clearFieldErrors(productFieldPairs);
    clearMessage(productResult);

    var name = nameInput.value.trim();
    var price = readInteger(priceInput);
    var stock = readInteger(stockInput);
    var emoji = emojiInput.value.trim();
    var imageUrl = imageInput.value.trim();
    var description = descInput.value.trim();
    var firstInvalid = null;

    function invalid(input, message) {
      var pair = productFieldPairs.filter(function (p) { return p[0] === input; })[0];
      showFieldError(input, pair[1], message);
      firstInvalid = firstInvalid || input;
    }

    if (name.length < 1 || name.length > 60) {
      invalid(nameInput, "상품 이름은 1자 이상 60자 이하로 입력해 주세요.");
    }
    if (isNaN(price) || price < 0 || price > 100000000) {
      invalid(priceInput, "가격은 0 이상 100,000,000 이하의 숫자로 입력해 주세요.");
    }
    if (isNaN(stock) || stock < 0 || stock > 100000) {
      invalid(stockInput, "재고는 0 이상 100,000 이하의 숫자로 입력해 주세요.");
    }
    var emojiLength = Array.from(emoji).length;
    if (emojiLength < 1 || emojiLength > 8) {
      invalid(emojiInput, "대표 이모지를 1~8글자로 입력해 주세요. (예: 🍎)");
    }
    if (imageUrl && !/^https:\/\/\S+$/i.test(imageUrl)) {
      invalid(imageInput, "이미지 주소는 https:// 로 시작해야 해요. 쓰지 않으려면 비워 두세요.");
    }
    if (description.length > 1000) {
      invalid(descInput, "상품 설명은 1000자 이하로 입력해 주세요.");
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    var body = {
      name: name,
      description: description,
      price: price,
      stock: stock,
      emoji: emoji,
      image_url: imageUrl || null,
      is_active: activeInput.checked
    };
    var isEdit = editingProductId !== null;

    productSaveButton.disabled = true;
    productSaveButton.textContent = "저장 중...";

    request(isEdit ? "/rest/v1/products?id=eq." + editingProductId : "/rest/v1/products", {
      method: isEdit ? "PATCH" : "POST",
      prefer: "return=minimal",
      body: body
    }).then(function (response) {
      if (response.ok) {
        showMessage(productResult, isEdit ? "상품을 수정했어요." : "상품을 추가했어요.", true);
        closeProductForm();
        loadProducts();
      } else {
        showMessage(productResult, failText(response), false);
      }
      productResult.focus();
    }).catch(function () {
      showMessage(productResult, "서버에 연결하지 못했어요.", false);
      productResult.focus();
    }).then(function () {
      productSaveButton.disabled = false;
      productSaveButton.textContent = "저장하기";
    });
  });

  /* ======================= 주문 관리 ======================= */

  var orderList = document.getElementById("order-admin-list");
  var orderSummary = document.getElementById("order-summary");
  var orderResult = document.getElementById("order-result");
  var orderFilter = document.getElementById("order-filter");
  var orderRefreshButton = document.getElementById("order-refresh-button");

  var STATUS_ORDER = ["paid", "preparing", "shipping", "delivered", "cancelled"];

  function createOrderCard(order) {
    var card = document.createElement("li");
    card.className = "order-card";

    var head = document.createElement("div");
    head.className = "order-head";
    var title = document.createElement("h3");
    title.textContent = "주문번호 " + order.order_id;
    head.appendChild(title);
    var badge = document.createElement("span");
    badge.className = "status-badge status-" + order.order_status;
    badge.textContent = Site.statusText(order.order_status);
    head.appendChild(badge);
    card.appendChild(head);

    var meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = Site.formatDateTime(order.order_created_at) + " · 주문자 " + order.order_user_email;
    card.appendChild(meta);

    var items = document.createElement("ul");
    items.className = "order-items";
    order.order_items.forEach(function (item) {
      var li = document.createElement("li");
      li.textContent = item.name + " · " + Site.formatPrice(item.price) + " × " + item.quantity + "개";
      items.appendChild(li);
    });
    card.appendChild(items);

    var total = document.createElement("p");
    total.className = "cart-total";
    total.appendChild(document.createTextNode("결제 금액 "));
    var strong = document.createElement("strong");
    strong.textContent = Site.formatPrice(order.order_total);
    total.appendChild(strong);
    card.appendChild(total);

    var shipping = document.createElement("p");
    shipping.className = "meta";
    shipping.textContent = "받는 분 " + order.order_recipient + " · " + order.order_phone +
                           " · " + order.order_address +
                           (order.order_memo ? " · 메모: " + order.order_memo : "");
    card.appendChild(shipping);

    /* 상태 변경 */
    var actions = document.createElement("div");
    actions.className = "order-actions";

    var select = document.createElement("select");
    select.setAttribute("aria-label", "주문번호 " + order.order_id + " 상태");
    STATUS_ORDER.forEach(function (status) {
      var option = document.createElement("option");
      option.value = status;
      option.textContent = Site.statusText(status);
      option.selected = status === order.order_status;
      select.appendChild(option);
    });
    var isCancelled = order.order_status === "cancelled";
    select.disabled = isCancelled;

    var button = document.createElement("button");
    button.type = "button";
    button.className = "mini-button edit";
    button.textContent = "상태 변경";
    button.disabled = isCancelled;
    button.setAttribute("aria-label", "주문번호 " + order.order_id + " 상태 변경");
    button.addEventListener("click", function () {
      changeOrderStatus(order, select.value, button);
    });

    actions.appendChild(select);
    actions.appendChild(button);
    if (isCancelled) {
      var note = document.createElement("span");
      note.className = "meta";
      note.textContent = "취소된 주문은 바꿀 수 없어요.";
      actions.appendChild(note);
    }
    card.appendChild(actions);

    return card;
  }

  function loadOrders() {
    request("/rest/v1/rpc/admin_list_orders", {
      method: "POST",
      body: { p_status: orderFilter.value || null }
    }).then(function (response) {
      if (!response.ok) {
        showMessage(orderResult, failText(response), false);
        return;
      }
      orderList.textContent = "";
      var filterName = orderFilter.value ? Site.statusText(orderFilter.value) + " " : "";
      orderSummary.textContent = response.data.length === 0
        ? "해당하는 " + filterName + "주문이 없어요."
        : filterName + "주문 " + response.data.length + "건 (최신순, 최대 300건)";
      response.data.forEach(function (order) {
        orderList.appendChild(createOrderCard(order));
      });
    }).catch(function () {
      showMessage(orderResult, "서버에 연결하지 못했어요.", false);
    });
  }

  function changeOrderStatus(order, newStatus, button) {
    clearMessage(orderResult);
    if (newStatus === order.order_status) {
      showMessage(orderResult, "이미 같은 상태예요.", false);
      orderResult.focus();
      return;
    }
    if (newStatus === "cancelled") {
      var question = "주문번호 " + order.order_id + "을(를) 취소할까요?\n" +
                     "취소하면 재고가 되돌아가고, 취소한 주문은 다시 바꿀 수 없어요.";
      if (!window.confirm(question)) {
        return;
      }
    }
    button.disabled = true;

    request("/rest/v1/rpc/admin_set_order_status", {
      method: "POST",
      body: { p_id: order.order_id, p_status: newStatus }
    }).then(function (response) {
      if (response.ok) {
        showMessage(orderResult, "주문번호 " + order.order_id + " 상태를 '" +
                    Site.statusText(newStatus) + "'(으)로 바꿨어요.", true);
        loadOrders();
      } else {
        showMessage(orderResult, failText(response), false);
        button.disabled = false;
      }
      orderResult.focus();
    }).catch(function () {
      showMessage(orderResult, "서버에 연결하지 못했어요.", false);
      button.disabled = false;
    });
  }

  orderFilter.addEventListener("change", function () {
    clearMessage(orderResult);
    loadOrders();
  });

  orderRefreshButton.addEventListener("click", function () {
    clearMessage(orderResult);
    loadOrders();
  });
})();
