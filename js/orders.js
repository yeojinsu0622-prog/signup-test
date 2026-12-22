(function () {
  "use strict";

  if (!Auth.requireLogin()) {
    return;
  }
  Auth.setupHeader();

  var list = document.getElementById("order-list");
  var emptyBox = document.getElementById("orders-empty");
  var result = document.getElementById("result");

  function showResult(message, isSuccess) {
    result.textContent = message;
    result.className = "result " + (isSuccess ? "success" : "failure");
  }

  /* 주문 한 건을 카드로 그리기 (모든 글자는 textContent 로 넣어 안전하게 처리) */
  function createOrderCard(order) {
    var card = document.createElement("li");
    card.className = "order-card";

    var head = document.createElement("div");
    head.className = "order-head";

    var title = document.createElement("h3");
    title.textContent = "주문번호 " + order.id;
    head.appendChild(title);

    var status = document.createElement("span");
    status.className = "status-badge status-" + order.status;
    status.textContent = Site.statusText(order.status);
    head.appendChild(status);
    card.appendChild(head);

    var date = document.createElement("p");
    date.className = "meta";
    date.textContent = Site.formatDateTime(order.created_at);
    card.appendChild(date);

    var items = document.createElement("ul");
    items.className = "order-items";
    order.order_items.forEach(function (item) {
      var li = document.createElement("li");
      li.textContent = item.product_name + " · " + Site.formatPrice(item.unit_price) +
                       " × " + item.quantity + "개";
      items.appendChild(li);
    });
    card.appendChild(items);

    var total = document.createElement("p");
    total.className = "cart-total";
    total.appendChild(document.createTextNode("결제 금액 "));
    var strong = document.createElement("strong");
    strong.textContent = Site.formatPrice(order.total_price);
    total.appendChild(strong);
    card.appendChild(total);

    var shipping = document.createElement("p");
    shipping.className = "meta";
    shipping.textContent = "받는 분 " + order.recipient + " · " + order.address;
    card.appendChild(shipping);

    return card;
  }

  function load() {
    Auth.api("/rest/v1/orders?select=id,status,total_price,recipient,address,created_at," +
             "order_items(product_name,unit_price,quantity)" +
             "&order=created_at.desc,id.desc&limit=50")
      .then(function (response) {
        if (!response.ok) {
          showResult(Site.errorText(response), false);
          return;
        }
        list.textContent = "";
        emptyBox.hidden = response.data.length > 0;
        response.data.forEach(function (order) {
          list.appendChild(createOrderCard(order));
        });
      })
      .catch(function () {
        showResult("서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.", false);
      });
  }

  /* 주문 직후에는 완료 안내를 보여줌 */
  var done = new URLSearchParams(window.location.search).get("done");
  if (/^[0-9]+$/.test(done || "")) {
    showResult("주문이 완료되었어요! (주문번호 " + done + ", 모의 결제) 감사합니다.", true);
  }

  load();
})();
