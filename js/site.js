/*
 * 사이트 공통 기능 (모든 페이지에서 사용)
 * - 상단 메뉴에서 지금 보는 페이지 표시
 * - 장바구니 개수 표시
 * - 가격 표시, 상품 그림 만들기, 장바구니 담기, 페이지 이동 막대
 * auth.js 가 먼저 불러와져 있어야 합니다.
 */
var Site = (function () {
  "use strict";

  var STATUS_TEXT = {
    paid: "결제완료",
    preparing: "배송준비",
    shipping: "배송중",
    delivered: "배송완료",
    cancelled: "주문취소"
  };

  function statusText(status) {
    return STATUS_TEXT[status] || status;
  }

  /* 3900 -> 3,900원 */
  function formatPrice(value) {
    return Number(value).toLocaleString("ko-KR") + "원";
  }

  /* 2026-12-22 15:30 */
  function formatDateTime(isoText) {
    var date = new Date(isoText);
    var pad = function (n) { return String(n).padStart(2, "0"); };
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
           " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
  }

  /* https 로 시작하는 주소만 그림으로 사용 (안전을 위해) */
  function isSafeImageUrl(url) {
    return typeof url === "string" && /^https:\/\//i.test(url);
  }

  /* 상품 그림: 이미지 주소가 있으면 사진, 없으면 큰 이모지 */
  function createVisual(product, extraClass) {
    var box = document.createElement("div");
    box.className = "product-visual" + (extraClass ? " " + extraClass : "");

    function showEmoji() {
      box.textContent = "";
      var emoji = document.createElement("span");
      emoji.className = "emoji";
      emoji.setAttribute("aria-hidden", "true");
      emoji.textContent = product.emoji || "🎁";
      box.appendChild(emoji);
    }

    if (isSafeImageUrl(product.image_url)) {
      var image = document.createElement("img");
      image.src = product.image_url;
      image.alt = "";
      image.loading = "lazy";
      image.addEventListener("error", showEmoji);
      box.appendChild(image);
    } else {
      showEmoji();
    }
    return box;
  }

  /* 로그인 페이지로 보내기 (로그인하면 지금 보던 페이지로 돌아옴) */
  function goLogin() {
    var current = window.location.pathname.split("/").pop() || "index.html";
    window.location.href = "login.html?next=" + encodeURIComponent(current + window.location.search);
  }

  /* 서버 오류를 사람이 읽을 문장으로 */
  function errorText(response) {
    var data = response.data || {};
    if (data.code === "P0001" && data.message) {
      return data.message;
    }
    if (response.status === 401 || data.code === "42501") {
      return "로그인이 필요합니다.";
    }
    if (data.code === "PGRST202" || data.code === "42P01" || response.status === 404) {
      return "쇼핑몰 기능이 아직 설치되지 않았습니다. (SQL 4번을 실행했는지 확인해 주세요)";
    }
    return "요청에 실패했습니다.";
  }

  /* 상단 장바구니 개수 */
  function refreshCartCount() {
    var badge = document.getElementById("cart-count");
    if (!badge) {
      return;
    }
    if (!Auth.getSession()) {
      badge.hidden = true;
      return;
    }
    Auth.api("/rest/v1/cart_items?select=quantity", { allowAnonymous: true })
      .then(function (response) {
        if (!response.ok || !Array.isArray(response.data)) {
          badge.hidden = true;
          return;
        }
        var total = response.data.reduce(function (sum, item) { return sum + item.quantity; }, 0);
        badge.textContent = String(total);
        badge.hidden = total === 0;
      })
      .catch(function () {
        badge.hidden = true;
      });
  }

  /* 장바구니에 담기. 로그인이 안 되어 있으면 로그인 페이지로 이동 */
  function addToCart(productId, quantity) {
    if (!Auth.getSession()) {
      goLogin();
      return Promise.resolve({ ok: false, redirected: true });
    }
    return Auth.api("/rest/v1/rpc/add_to_cart", {
      method: "POST",
      body: { p_product_id: productId, p_quantity: quantity }
    }).then(function (response) {
      if (response.ok) {
        refreshCartCount();
        return { ok: true };
      }
      return { ok: false, message: errorText(response) };
    }).catch(function () {
      return { ok: false, message: "서버에 연결하지 못했습니다." };
    });
  }

  /* 내 장바구니 불러오기 (상품 정보 포함) */
  function loadCart() {
    return Auth.api("/rest/v1/cart_items?select=product_id,quantity," +
                    "products(id,name,price,stock,emoji,image_url,is_active)" +
                    "&order=created_at.asc,product_id.asc")
      .then(function (response) {
        if (!response.ok) {
          return { ok: false, message: errorText(response) };
        }
        return { ok: true, items: response.data };
      })
      .catch(function () {
        return { ok: false, message: "서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요." };
      });
  }

  /* 장바구니 한 줄에 문제가 있으면 안내 문구를 돌려줌 (없으면 빈 문자열) */
  function cartProblem(item) {
    var product = item.products;
    if (!product || !product.is_active) {
      return "판매가 중지된 상품이에요. 삭제해 주세요.";
    }
    if (product.stock < 1) {
      return "품절이에요. 삭제해 주세요.";
    }
    if (item.quantity > product.stock) {
      return "재고가 부족해요. 남은 수량은 " + product.stock + "개예요.";
    }
    return "";
  }

  function createPageItem(label, ariaLabel, isCurrent, href) {
    var element;
    if (isCurrent) {
      element = document.createElement("span");
      element.className = "page-item current";
      element.setAttribute("aria-current", "page");
    } else {
      element = document.createElement("a");
      element.className = "page-item";
      element.href = href;
    }
    element.setAttribute("aria-label", ariaLabel);
    element.textContent = label;
    return element;
  }

  /* 페이지 이동 막대: buildHref(번호) 가 각 번호의 주소를 돌려줌 */
  function renderPagination(container, currentPage, totalPages, buildHref) {
    var windowSize = 5;
    container.textContent = "";
    if (totalPages < 1) {
      return;
    }
    var start = Math.max(1, currentPage - Math.floor(windowSize / 2));
    var end = Math.min(totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);

    if (currentPage > 1) {
      container.appendChild(createPageItem("이전", "이전 페이지", false, buildHref(currentPage - 1)));
    }
    for (var page = start; page <= end; page++) {
      container.appendChild(createPageItem(String(page), page + "페이지", page === currentPage, buildHref(page)));
    }
    if (currentPage < totalPages) {
      container.appendChild(createPageItem("다음", "다음 페이지", false, buildHref(currentPage + 1)));
    }
  }

  /* 상단 메뉴에서 지금 페이지에 표시 */
  function markNav() {
    var file = window.location.pathname.split("/").pop() || "index.html";
    var map = { "product.html": "shop.html", "checkout.html": "cart.html" };
    var target = map[file] || file;
    var links = document.querySelectorAll(".main-nav a");
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute("href") === target) {
        links[i].setAttribute("aria-current", "page");
      }
    }
  }

  markNav();
  refreshCartCount();

  return {
    statusText: statusText,
    formatPrice: formatPrice,
    formatDateTime: formatDateTime,
    createVisual: createVisual,
    goLogin: goLogin,
    errorText: errorText,
    addToCart: addToCart,
    loadCart: loadCart,
    cartProblem: cartProblem,
    refreshCartCount: refreshCartCount,
    renderPagination: renderPagination
  };
})();
