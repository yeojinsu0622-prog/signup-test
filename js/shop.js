(function () {
  "use strict";

  var PAGE_SIZE = 8;   /* 한 페이지에 보여줄 상품 수 */

  Auth.setupHeader();

  var grid = document.getElementById("product-grid");
  var emptyNotice = document.getElementById("empty-notice");
  var pagination = document.getElementById("pagination");
  var result = document.getElementById("result");

  function showResult(message, isSuccess) {
    result.textContent = message;
    result.className = "result " + (isSuccess ? "success" : "failure");
  }

  function getCurrentPage() {
    var value = new URLSearchParams(window.location.search).get("page");
    var number = /^[0-9]+$/.test(value || "") ? parseInt(value, 10) : 1;
    return number >= 1 ? number : 1;
  }

  /* 재고 안내 문구 */
  function stockLabel(product) {
    if (product.stock < 1) {
      return { text: "품절", className: "stock sold-out" };
    }
    if (product.stock <= 5) {
      return { text: "남은 수량 " + product.stock + "개", className: "stock few" };
    }
    return { text: "재고 있음", className: "stock" };
  }

  function createCard(product) {
    var item = document.createElement("li");
    item.className = "product-card";

    var link = document.createElement("a");
    link.className = "product-link";
    link.href = "product.html?id=" + encodeURIComponent(product.id);

    var name = document.createElement("h3");
    name.textContent = product.name;

    var price = document.createElement("p");
    price.className = "price";
    price.textContent = Site.formatPrice(product.price);

    link.appendChild(Site.createVisual(product));
    link.appendChild(name);
    link.appendChild(price);
    item.appendChild(link);

    var label = stockLabel(product);
    var stock = document.createElement("p");
    stock.className = label.className;
    stock.textContent = label.text;
    item.appendChild(stock);

    var button = document.createElement("button");
    button.type = "button";
    button.className = "add-button";
    button.textContent = product.stock < 1 ? "품절이에요" : "장바구니 담기";
    button.disabled = product.stock < 1;
    button.setAttribute("aria-label", product.name + " 장바구니 담기");
    button.addEventListener("click", function () {
      button.disabled = true;
      Site.addToCart(product.id, 1).then(function (outcome) {
        if (outcome.redirected) {
          return;
        }
        if (outcome.ok) {
          showResult(product.name + "을(를) 장바구니에 담았어요!", true);
        } else {
          showResult(outcome.message, false);
        }
        button.disabled = product.stock < 1;
        result.focus();
      });
    });
    item.appendChild(button);

    return item;
  }

  function loadProducts() {
    var currentPage = getCurrentPage();
    var offset = (currentPage - 1) * PAGE_SIZE;
    var path = "/rest/v1/products?select=id,name,price,stock,emoji,image_url" +
               "&is_active=eq.true&order=id.asc&limit=" + PAGE_SIZE + "&offset=" + offset;

    Auth.api(path, { allowAnonymous: true, prefer: "count=exact" })
      .then(function (response) {
        if (response.status === 416 && currentPage > 1) {
          window.location.replace("shop.html");
          return;
        }
        if (!response.ok) {
          showResult(Site.errorText(response), false);
          return;
        }

        var total = parseInt((response.range || "").split("/")[1], 10);
        if (isNaN(total)) {
          total = response.data.length;
        }

        grid.textContent = "";
        emptyNotice.hidden = total > 0;
        response.data.forEach(function (product) {
          grid.appendChild(createCard(product));
        });
        Site.renderPagination(pagination, currentPage, Math.ceil(total / PAGE_SIZE), function (page) {
          return "shop.html?page=" + page;
        });
      })
      .catch(function () {
        showResult("서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.", false);
      });
  }

  loadProducts();
})();
