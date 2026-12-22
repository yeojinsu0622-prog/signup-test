(function () {
  "use strict";

  Auth.setupHeader();

  var titleBox = document.getElementById("post-title");
  var metaBox = document.getElementById("post-meta");
  var contentBox = document.getElementById("post-content");
  var deleteButton = document.getElementById("delete-button");
  var result = document.getElementById("result");

  function showResult(message, isSuccess) {
    result.textContent = message;
    result.className = "result " + (isSuccess ? "success" : "failure");
  }

  /* 주소의 ?id=숫자 에서 글 번호 꺼내기 (숫자가 아니면 거부) */
  var params = new URLSearchParams(window.location.search);
  var postId = params.get("id");
  if (!/^[0-9]+$/.test(postId || "")) {
    titleBox.textContent = "잘못된 주소입니다.";
    return;
  }

  function loadPost() {
    Auth.api("/rest/v1/posts?id=eq." + postId + "&select=*", { allowAnonymous: true })
      .then(function (response) {
        if (!response.ok || !response.data || response.data.length === 0) {
          titleBox.textContent = "글을 찾을 수 없습니다.";
          return;
        }
        var post = response.data[0];
        document.title = post.title + " - 커뮤니티 게시판 테스트";
        titleBox.textContent = post.title;
        metaBox.textContent = post.author_name + " · " + new Date(post.created_at).toLocaleString("ko-KR");
        contentBox.textContent = post.content;

        /* 내가 쓴 글에만 삭제 버튼 표시 */
        var session = Auth.getSession();
        if (session && post.user_id === session.userId) {
          deleteButton.hidden = false;
        }
      })
      .catch(function () {
        titleBox.textContent = "서버에 연결하지 못했습니다.";
      });
  }

  deleteButton.addEventListener("click", function () {
    if (!window.confirm("이 글을 삭제할까요? 삭제하면 되돌릴 수 없습니다.")) {
      return;
    }
    deleteButton.disabled = true;

    Auth.api("/rest/v1/posts?id=eq." + postId, {
      method: "DELETE",
      prefer: "return=minimal"
    })
      .then(function (response) {
        if (response.ok) {
          window.location.replace("index.html");
        } else {
          showResult("삭제에 실패했습니다.", false);
          deleteButton.disabled = false;
          result.focus();
        }
      })
      .catch(function () {
        showResult("서버에 연결하지 못했습니다.", false);
        deleteButton.disabled = false;
        result.focus();
      });
  });

  loadPost();
})();
