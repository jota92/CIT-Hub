# CIT Hub Web App API

> CIT Hub拡張機能の画面はローカルHTML Web Appで作成します。
> 全APIのJSON形式は [`api-reference.json`](api-reference.json) を参照してください。

## APIでできること

APIは、隔離されたHTML Web AppからCIT Hubの本人データと端末機能を安全に使うための入口です。時間割、課題、ToDo、授業メモを使う学生生活支援、カメラ・写真・ファイル・音声・センサーを使う記録ツール、通知・共有・ブラウザ連携を使う日常ツールを作れます。

データは自動でHTMLへ渡されません。Web Appが`window.CITHub.call(operation, args)`で必要な操作を呼び出すと、ホストが権限・対応環境・ユーザー操作の要否を検査し、成功した本人の値をPromiseの戻り値として返します。受け取った値はWeb AppのJavaScript内だけで扱い、DOM、Canvas、SVGなどで画面へ表示します。パスワード、ワンタイムコード、Cookie、セッショントークン、他ユーザー情報、管理者情報は取得できません。

```js
async function loadToday() {
  try {
    const result = await window.CITHub.call('cit.timetable.today', {});
    renderTimetable(result);
  } catch (error) {
    showError(error.message || '時間割を読み込めませんでした。');
  }
}

async function saveDraft(draft) {
  await window.CITHub.call('storage.set', {
    key: 'my-extension.draft', value: draft
  });
}
```

利用者が作った内容を次回も残す場合は、開始時に`storage.get`で復元し、追加・編集・削除のたびに`storage.set`で保存します。ブラウザの`localStorage`、Cookie、IndexedDBは利用できません。すべての操作の引数・戻り値・権限・対応環境は、[操作一覧](api.html#operations)と`api-reference.json`で確認してください。

## アプリ内の設定

拡張機能の名前、バージョン、説明、権限はCIT Hubアプリで設定します。HTML Webアプリには画面の構造と動作を記述してください。アプリが必要とする情報や機能をアプリ内で選び、公開審査へ提出します。

## HTML Webアプリを用意する

CSSとJavaScriptをHTMLファイル内に記載します。CIT Hubアプリの「拡張機能をアップロード」からファイルを選ぶか、HTML本文を貼り付けてください。名前・バージョン・説明・権限はアプリ内で設定します。専用SDKやビルド手順は必要ありません。
## 3. HTMLの安全境界

ローカルWebViewで実行される未信頼コードとして検査されます。次は禁止です。

- 外部スクリプト、外部CSS、外部画像、iframe、任意URL遷移
- `fetch`、`XMLHttpRequest`、WebSocket、EventSource、Service Worker
- `eval`、`Function`、動的`import`、任意のネイティブコード
- Portal/Manabaのパスワード、OTP秘密鍵、Cookie、セッショントークンの取得
- 他ユーザーのデータや管理者データの取得

画面は標準DOM、CSS、SVG、Canvas、Web Animationsで作成できます。Claude生成では、セマンティックHTML、ライト/ダーク対応、レスポンシブ配置、アクセシビリティ、`prefers-reduced-motion`を必須とします。

## 4. CIT Hubブリッジ

全APIの引数、戻り値、権限、ユーザー操作、対応OSは [操作一覧](api.html#operations) と [`api-reference.json`](api-reference.json) に掲載しています。現行リファレンスには、現在の各プラットフォームのWeb Appブリッジが実際に受け付ける136操作だけを個別のoperationとして収録しています。成功時は値を返し、失敗時は `{code, message}` を持つエラーとして拒否されます。

### 全機能カタログ

`api-reference.json`は概要だけの一覧ではありません。`operations`の各要素に、HTMLから渡すoperation名、宣言する権限、ユーザー操作の要否、対応OS、引数と戻り値の契約を収録しています。複数の操作を同じ権限で使う場合も、`name`は個別のoperation名です。`server.*`、`files.*`、`network.*`、`cit.*`のような操作も同じ`window.CITHub.call()`から呼び出します。

```js
const result = await window.CITHub.call('cit.timetable.today', {});

const file = await window.CITHub.call('files.selection.pick', {
  kind: 'image'
});

const saved = await window.CITHub.call('server.kv.set', {
  key: 'last-view', value: { at: Date.now() }
});
```

返却値の共通エラーは`commonErrors`に収録しています。端末依存・OS許可・ユーザー操作が必要な操作は、`permissions.status`、`permissions.request`、`capabilities.has`で実行前に確認してください。未対応端末で機能を隠すのではなく、`unsupported`を画面に表示して代替操作を案内します。

HTMLからCIT Hubの機能を使う唯一の入口は`window.CITHub`です。

```js
const host = await window.CITHub.ready();
const today = await window.CITHub.call('cit.timetable.today', {});
const stop = window.CITHub.on('resume', () => refresh());
```

`ready()`はホスト情報を返します。`on()`は解除関数を返します。`call()`は権限、ユーザー操作、端末Capability、ホストAPIバージョンを検査してから実行します。エラーは`{code, message}`として返るため、必ず`try/catch`で画面に表示してください。

### 本人データ

時間割・授業・課題・ToDo・授業メモ・学年暦など、本人のデータを読み取ります。アプリ内で必要な権限を設定し、審査で承認された場合だけ取得できます。操作ごとの用途は、下の「全操作の一覧（用途別）」の「時間割・授業」「課題」「ToDo・授業メモ」「学校・アプリの設定データ」を見てください。

### 端末機能

カメラ・写真・録音・センサー・現在地・通知・共有などは、権限を宣言し、利用者のボタン操作の中で呼び出します（OS の許可も別に求められます）。操作ごとの用途と必要な権限は、下の「全操作の一覧（用途別）」を見てください。

カメラ撮影、写真保存、センサー読み取りなどは、HTMLのボタン操作から呼び出してください。ブリッジが操作元を検証するため、タイマーや起動処理からの呼び出しは拒否されます。

```html
<button id="photo">写真を撮る</button>
<button id="motion">センサーを読む</button>
<script>
  photo.onclick = async () => {
    const result = await window.CITHub.call('camera.capture', {
      key: 'capturedPhoto', kind: 'photo', maxSeconds: 0
    });
    console.log(result.key);
  };
  motion.onclick = async () => {
    const result = await window.CITHub.call('sensors.read', {
      kind: 'accelerometer'
    });
    console.log(result);
  };
</script>
```

撮影・選択したファイルは`files.selection.read`で読み取り、`photos.save`で写真フォルダへ保存できます。端末内のユーザー情報は`profile.read`、`settings.read`、`extensions.read`、`timetable.read`、`assignments.read`など、アプリ内の権限設定で許可され、審査で承認された場合だけ取得できます。パスワード、OTP秘密鍵、Cookie、セッショントークン、他ユーザー情報は取得できません。

### ローカル保存

| operation | 必要な権限 | 用途 |
|---|---|---|
| `storage.get` / `set` / `has` / `remove` / `keys` | なし | 拡張機能・ユーザーごとの端末内保存 |
| `secureStorage.get` / `set` / `delete` | なし | 端末の保護領域への保存 |
| `files.read` / `write` / `delete` / `list` | `files.storage` | 拡張機能専用領域 |
| `files.selection.pick` / `files.selection.pickMultiple` / `files.selection.read` | `files.user`, `files.selection.read` | ユーザーが選択したファイル |
| `files.export` / `saveAs` | `files.storage` | ユーザー操作による書き出し |

### 拡張機能サーバー

| operation | 必要な権限 | 用途 |
|---|---|---|
| `server.function` | `server.functions` | 審査済み関数の限定実行 |
| `server.cron.register` / `unregister` / `status` | `server.functions` | サーバー上のベストエフォート定期処理 |
| `server.files` | `cloud.storage` | `action: list/get/put/delete`で扱うユーザー・拡張機能単位の暗号化ファイル |
| `server.db.insert/query/update/delete/transaction` | `cloud.storage` | 拡張機能ごとの暗号化レコード保存。テーブル名は拡張機能内で分離 |
| `server.kv.get/set/delete` | `cloud.storage` | 拡張機能ごとの暗号化キー・バリュー保存。キーは1〜90文字 |

`server.db.insert`は`{table, id, value}`、`query`は`{table, filters?, limit?, cursor?}`、`update`は`{table, id, value, expectedRevision}`、`delete`は`{table, id, expectedRevision}`、`transaction`は`{operations}`を渡します。`value`はJSONオブジェクトで、1レコード16KiB以内です。更新・削除は返された`revision`を`expectedRevision`として渡します。`server.kv`は`{key, value?, expectedRevision?}`を渡し、`get`は`{value, revision}`、`set`は`{revision}`、`delete`は`{deleted}`を返します。これらの操作はアプリ内で`server-data`/`cloud-user`へ安全に変換され、iOS・iPadOS・macOS・AndroidのWeb Appから同じ名前で利用できます。

サーバー関数は端末上で実行されず、ユーザーのパスワード、OTP、Cookie、セッショントークンは渡されません。管理者データや他ユーザーのデータは取得できません。

## 5. ライフサイクル

`window.CITHub.on()`で`resume`、`suspend`、`appear`、`disappear`、`openURL`、`notification`、`networkChange`を購読できます。画面を離れるときは解除関数を呼び、非同期処理の結果が破棄済み画面へ反映されないようにしてください。

## 6. 審査と更新

審査ではHTML、アプリ内で設定した権限、外部通信、データ範囲、エラー処理を検査します。審査前の下書きは作成者の端末だけで動作確認できます。公開版は承認後に配布されます。更新版もWeb App形式で提出します。

## 7. エラー

代表的なエラーコードは`permission_denied`、`user_action_required`、`unsupported`、`network_error`、`not_found`、`rate_limited`、`storage_error`、`validation_error`、`host_update_required`です。エラーコードを画面へ表示し、再試行・権限設定・ユーザー操作など次の手順を案内してください。

詳細なoperation、引数、戻り値、対応OSは、このAPIリファレンスと[HTML APIリファレンス](api.html#operations)を参照してください。実装には専用SDKやビルド環境は必要ありません。

## データの形（よく使うもの）

- 曜日 `weekday` は 0=日曜, 1=月曜 … 6=土曜。`dayName` は「日月火水木金土」の1文字。`period` は文字列（例: "1"）、`startMinutes` / `endMinutes` は0時からの分で、null の場合があります。
- 授業（`cit.courses.*`、`cit.timetable.*`）: `{id, term, name, classroom, weekday, dayName, period, startMinutes, endMinutes, teacher, syllabus, hasSyllabus}`。授業名は `name` で、`title` ではありません。`cit.timetable.*` の項目には `date`（yyyy-MM-dd）も付きます。
- 課題（`cit.assignments.*`）: `{id, type, title, course, courseName, startAt, deadline, dueDate, url}`。日付は ISO 8601 文字列または null です。
- ToDo（`cit.todo.list`）: `{id, title, detail, url, completed, deadline, notificationMode, notificationDate, createdAt, attachments}`。
- 授業メモ（`cit.courseNotes.*`）: `{id, courseKey, content}`。
- 一覧系の操作は `{items: [...]}`、単体取得は `{item}` を返します。配列そのものではありません。
- 時間割の操作（`cit.timetable.*`）には `timetable.read` 権限が必要です。

<!-- GENERATED API OPERATIONS START -->
## 全操作の一覧（用途別）

136件すべての操作を、用途ごとに分けて説明します。引数・戻り値は [`api-reference.json`](api-reference.json) と [操作一覧](api.html#operations) を見てください。

### 時間割・授業

履修している授業と時間割を読み取ります。「次の授業は何か」「今日の空きコマはいつか」のような機能に使います。時間割の操作はすべて timetable.read 権限が必要です。曜日 weekday は 0=日曜〜6=土曜です。

- `cit.timetable.today`（timetable.read）: 今日（または date で指定した日）の授業を、開始時刻順に返します。「今日の予定」画面の基本になります。
- `cit.timetable.tomorrow`（timetable.read）: 明日の授業を返します。item は明日の最初の授業、items は明日の全授業です。
- `cit.timetable.week`（timetable.read）: 今週（月曜〜日曜。date を渡すとその日を含む週）の授業を、日付順にまとめて返します。週間表を作るときに使います。
- `cit.timetable.at`（timetable.read）: 指定した日（date）の授業を返します。period を渡すとその時限だけに絞ります。
- `cit.timetable.current`（timetable.read）: 今まさに授業中の授業を返します。授業中でなければ item は null です。「いま何の授業か」を表示するときに使います。
- `cit.timetable.next`（timetable.read）: 次に始まる授業を返します。今日の残りに無ければ、7日先までで最初の授業を探します。「次の授業まであと◯分」の表示に向いています。
- `cit.timetable.freePeriods`（timetable.read）: 指定した日（既定は今日）の「授業が入っていない時限」を返します。空きコマの活用や、課題を進める時間の提案に使います。
- `cit.courses.list`（timetable.read）: 履修授業の一覧を返します。曜日や時限の情報も含みます。query で授業名・教員名を絞り込めます。
- `cit.courses.get`（timetable.read）: 授業を1件、id（courseId）で取得します。見つからなければ item は null です。
- `cit.courses.search`（timetable.read）: 授業名や教員名に文字列を含む授業を探します。
- `cit.courses.byWeekday`（timetable.read）: 指定した曜日の授業を返します。weekday は 0=日曜〜6=土曜（7 も日曜として受け付けます）。
- `cit.courses.forPeriod`（timetable.read）: 指定した時限（例: "3"）の授業を、曜日をまたいで返します。

### 課題

manaba の課題を読み取ります。締切が近い順の一覧、授業ごとの課題、検索などを作れます（assignments.read 権限）。課題は取得済みのものだけが対象で、提出や編集はできません。

- `cit.assignments.list`（assignments.read）: 課題の一覧を、締切の近い順に返します。limit で件数を絞れます（最大200）。各課題は id, type, title, course, courseName, startAt, deadline, dueDate, url を持ちます。
- `cit.assignments.get`（assignments.read）: 課題を1件、id で取得します。
- `cit.assignments.pending`（assignments.read）: 締切がまだ来ていない課題（締切未設定を含む）を返します。「やることリスト」向けです。
- `cit.assignments.overdue`（assignments.read）: 締切を過ぎた課題を返します。「期限切れの課題」の警告表示に使います。
- `cit.assignments.dueSoon`（assignments.read）: 今から days 日以内（1〜90、既定7）に締切が来る課題を返します。「今週の締切」の表示に使います。
- `cit.assignments.search`（assignments.read）: 課題名・授業名に文字列を含む課題を探します。
- `cit.assignments.byCourse`（assignments.read）: 指定した授業（授業名）の課題だけを返します。
- `cit.assignments.between`（assignments.read）: 締切が startAt〜endAt（ISO 日時）の範囲にある課題を返します。カレンダー表示向けです。

### ToDo・授業メモ

CIT Hub の ToDo と授業メモを読み書きします。読み取りは todos.read / courseNotes.read、書き込みは todos.write / courseNotes.write の権限が必要です。

- `cit.todo.list`（todos.read）: CIT Hub の ToDo を返します。既定では未完了のみで、includeCompleted: true を渡すと完了済みも含みます。
- `cit.todo.write`（todos.write）: ToDo の追加・更新・削除・完了/未完了の切り替えをします（action で指定）。更新・削除は、直前に読み取った内容を expected として渡し、途中で変更されていないか確認します。 本人の ToDo を書き換えるため、利用者の操作に結びつけて呼び出してください。
- `cit.courseNotes.list`（courseNotes.read）: 授業ごとのメモを返します。courseId を渡すとその授業のメモだけになります。
- `cit.courseNotes.get`（courseNotes.read）: 授業メモを1件、id で取得します。
- `cit.courseNotes.write`（courseNotes.write）: 授業メモを書き込みます。expected には、書き込み前に読み取った内容（なければ null）を渡し、他の操作で変更されていないか確認します。 空の content を渡すとメモを削除します。

### 学校・アプリの設定データ

学年暦の週番号、表示言語、そのほかアプリが持つ本人用データを読み取ります。

- `cit.calendar.weekNumber`（calendar.read）: 今日が1年の何週目か（ISO 週番号）を返します。
- `cit.settings.language`（settings.read）: アプリの表示言語（例: ja-JP）を返します。
- `cit.query`（権限不要）: 時間割・課題・学年暦・バス・学食などのデータを、キー名（query）で読み取る汎用の入口です。キーごとに必要な権限が異なります。 特別な事情がなければ、cit.timetable.* や cit.assignments.* のような専用の操作を使ってください。

### 端末内の保存

拡張機能の入力内容や進み具合を、この端末に保存して次回に復元します。ブラウザの localStorage や Cookie は保存されないので、必ずこの操作を使ってください。保存先は、ユーザーと拡張機能ごとに分かれています。

- `storage.get`（権限不要）: 保存した値を、キーで取り出します。保存されていなければ null です。起動時に呼んで、前回の状態を復元します。
- `storage.set`（権限不要）: 値（JSON で表せるもの）をキーで保存します。入力や操作の結果が変わるたびに、全体を保存し直します。
- `storage.has`（権限不要）: そのキーの値が保存されているかを true/false で返します。
- `storage.remove`（権限不要）: 指定したキーの保存値を消します。
- `storage.keys`（権限不要）: 保存済みのキーの一覧を返します。
- `storage.clear`（権限不要）: この拡張機能が保存した値を、すべて消します。リセット機能に使います。
- `storage.compareAndSet`（権限不要）: 「現在の値が expected と同じときだけ」新しい値に更新します。複数の画面や処理が同時に書き込むときの上書き事故を防ぎます。結果は true/false です。
- `secureStorage.get`（権限不要）: 暗号化された保護領域から文字列を取り出します。合言葉やトークンのような、他に見せたくない文字列向けです。 CIT Hub のパスワードや認証コードは保存・取得できません。
- `secureStorage.set`（権限不要）: 保護領域に文字列を保存します。通常の storage より安全な領域に入ります。
- `secureStorage.delete`（権限不要）: 保護領域に保存した文字列を消します。

### ファイルと画像

拡張機能専用のファイル領域（files.storage）と、利用者が選んだファイル（files.selection.*）を扱います。選んだファイルは、権限を持つ拡張機能だけが中身を読めます。

- `files.write`（files.storage）: 拡張機能専用のファイル領域に、ファイルを書き込みます（files.storage）。名前とデータ（base64）を渡します。
- `files.read`（files.storage）: 拡張機能専用の領域のファイルを読み込みます。
- `files.list`（files.storage）: 拡張機能専用の領域にあるファイルの一覧を返します。
- `files.info`（files.storage）: ファイルの大きさ・種類・画像の縦横などの情報だけを調べます。
- `files.exists`（files.storage）: 指定した名前のファイルが、拡張機能専用の領域にあるかを true/false で返します。
- `files.copy`（files.storage）: 拡張機能専用の領域の中で、ファイルをコピーします。
- `files.move`（files.storage）: 拡張機能専用の領域の中で、ファイルを移動（名前変更）します。
- `files.delete`（files.storage）: 拡張機能専用の領域のファイルを削除します。
- `files.export`（files.storage・ボタン操作が必要）: 保存したファイルを、利用者が選んだ場所（ファイル App など）に書き出します。name と suggestedName（保存名）を渡します。 ボタン操作の中で呼び出す必要があります。
- `files.selection.pick`（files.user + files.selection.read・ボタン操作が必要）: 写真・動画・音声・書類などを、OS のピッカーで利用者に選んでもらいます。選ばれたファイルは key で扱います。 ボタン操作の中で呼び出す必要があります。
- `files.selection.info`（files.selection.read）: 選ばれたファイル（key）の名前・大きさ・種類を調べます。
- `files.selection.read`（files.selection.read）: 選ばれたファイルの中身を、base64 で分割して読み込みます（1回あたり最大48KB。offset を進めて繰り返します）。
- `files.selection.preview`（files.user・ボタン操作が必要）: 選ばれたファイルをプレビュー用に読み込みます。
- `files.image.transform`（権限不要）: 選ばれた画像を、回転・反転・縮小などで加工して新しいファイルにします。
- `image.process`（files.storage + files.selection.read・ボタン操作が必要）: 画像を加工します（リサイズ、トリミング、回転、反転、圧縮、形式変換、サムネイル、位置情報などの削除）。結果は拡張機能専用の領域に保存されます。 ボタン操作の中で呼び出す必要があります。
- `media.generate`（files.storage・ボタン操作が必要）: PDF や QR コードなどのファイルを生成して、拡張機能専用の領域に保存します（action で種類を指定）。
- `media.exportPDF`（files.storage・ボタン操作が必要）: 保存済みの PDF を、利用者が選んだ場所に書き出します。 ボタン操作の中で呼び出す必要があります。
- `media.info`（files.selection.read・ボタン操作が必要）: 選ばれた画像・動画・音声の長さや大きさなどの情報を調べます。
- `media.playback`（files.selection.read・ボタン操作が必要）: 選ばれた音声・動画の再生・一時停止・停止、長さや再生位置の取得をします（action で指定）。
- `files.writeScannedDocument`（権限不要）: 書類スキャンで作った PDF を、拡張機能専用の領域に保存します（scanner.document から内部で使われます）。

### カメラ・録音・スキャン

撮影、録音、QR/バーコード読み取り、書類スキャンをします。いずれも利用者がボタンを押した操作の中で呼び出す必要があり、OS の許可（カメラ・マイク）も別に求められます。

- `camera.available`（camera.use）: この端末でカメラが使えるかを true/false で返します。使えない端末で、撮影ボタンを隠すときに使います。
- `camera.capture`（camera.use + files.selection.read・ボタン操作が必要）: 写真または動画を撮影します（kind: photo|video）。撮影したファイルは key で扱います。 ボタン操作の中で呼び出す必要があります。動画にはマイク権限も必要です。
- `camera.scan`（camera.use・ボタン操作が必要）: カメラで QR コードまたはバーコードを読み取り、文字列で返します。 ボタン操作の中で呼び出す必要があります。
- `scanner.document`（camera.use + files.storage・ボタン操作が必要）: 書類をカメラでスキャンして PDF にします（最大50ページ）。 ボタン操作の中で呼び出す必要があります。
- `audio.record`（microphone.use + files.selection.read・ボタン操作が必要）: マイクで録音します（最大300秒）。録音したファイルは key で扱います。 ボタン操作の中で呼び出す必要があります。
- `audio.stopRecording`（microphone.use + files.selection.read）: audio.record で始めた録音を、最大時間を待たずに途中で止めて、ファイルとして確定します。

### 写真・共有

写真を端末に保存したり、OS の共有シートで文字・URL・ファイルを渡したりします。保存や共有の前には、OS の確認画面が出ます。

- `photos.save`（photos.user + files.selection.read・ボタン操作が必要）: 選んだ（または撮影した）写真を、端末の写真ライブラリに保存します。保存前に OS の確認が出ます。 ボタン操作の中で呼び出す必要があります。
- `share.present`（権限不要）: OS の共有シートを開き、文字や URL を他のアプリへ渡します。items に {text, url} を1〜10件渡します。 ボタン操作の中で呼び出す必要があります。
- `share.file`（files.user + files.selection.read・ボタン操作が必要）: 選んだファイルを、OS の共有シートで他のアプリへ渡します。 ボタン操作の中で呼び出す必要があります。
- `share.image`（files.user + files.selection.read・ボタン操作が必要）: 選んだ画像を、OS の共有シートで他のアプリへ渡します。 ボタン操作の中で呼び出す必要があります。
- `clipboard.read`（clipboard.read or clipboard.write・ボタン操作が必要）: クリップボードの文字列を読み取ります（clipboard.read 権限）。 ボタン操作の中で呼び出す必要があります。
- `clipboard.write`（clipboard.write）: クリップボードに文字列をコピーします（clipboard.write 権限）。「コピー」ボタンに使います。

### 端末・センサー・位置情報

端末の種類や画面サイズ、センサー、現在地、触覚フィードバック、アクセシビリティの状態を調べます。

- `device.info`（権限不要）: 端末の種類（phone/tablet/desktop）、OS、画面の大きさ、言語、タイムゾーン、ライト/ダークを返します。画面の作り分けに使います。
- `sensors.read`（sensors.motion・ボタン操作が必要）: 加速度・ジャイロ・磁気・姿勢のセンサー値を1回読み取ります（kind で指定）。「振って決める」などに使います。 ボタン操作の中で呼び出す必要があります。
- `location.current`（location.use・ボタン操作が必要）: 現在地（緯度・経度・精度）を1回取得します（location.use 権限）。 ボタン操作の中で呼び出す必要があります。位置情報の OS 許可も別に必要です。
- `haptics.feedback`（権限不要）: 短い振動（触覚フィードバック）を出します。ボタン操作や、ゲームの当たりの演出に使います。style で強さを選べます。
- `accessibility.status`（権限不要）: 動きを減らす設定やスクリーンリーダーなど、端末のアクセシビリティ設定を返します。
- `background.status`（権限不要）: 端末がバックグラウンド更新を許可しているかを返します。
- `keyboard.focus`（権限不要・ボタン操作が必要）: 入力欄（key で指定）にフォーカスを移して、キーボードを出します。 ボタン操作の中で呼び出す必要があります。
- `keyboard.dismiss`（権限不要・ボタン操作が必要）: 画面に出ているキーボードを閉じます。入力が終わったときのボタンなどに使います。 ボタン操作の中で呼び出す必要があります。

### 通知

指定した日時にローカル通知を出します（notifications.schedule 権限）。通知の許可は OS 側でも必要で、設定は利用者の操作から行います。

- `notification.schedule`（notifications.schedule・ボタン操作が必要）: 指定日時（date）にローカル通知を出す予約をします。identifier, title, body, date を渡し、repeat で毎日・毎週にもできます。 ボタン操作の中で呼び出す必要があります。通知の OS 許可も必要です。
- `notification.cancel`（notifications.schedule・ボタン操作が必要）: 予約した通知を、identifier を指定して取り消します。
- `notification.cancelAll`（notifications.schedule・ボタン操作が必要）: この拡張機能が予約した通知を、すべて取り消します。
- `notification.listScheduled`（notifications.schedule）: この拡張機能が予約している通知の一覧を返します。
- `push.sendToCurrentUser`（notifications.schedule）: 自分の端末へ、サーバー経由でプッシュ通知を送ります（title, body）。1分に3回・1日に20回までの上限があります。 送り先は、この端末のみです。他のユーザーへは送れません。

### 画面・連携

ダイアログ表示、ブラウザやマップを開く、CIT Hub 内の画面へ移動する、ホーム用のウィジェットやショートカットを登録する、といった画面まわりの連携です。

- `ui.dialog`（権限不要・ボタン操作が必要）: OS の確認ダイアログ（OK/キャンセルなど）を表示し、選択結果を返します。 ボタン操作の中で呼び出す必要があります。
- `browser.open`（browser.open・ボタン操作が必要）: 指定した HTTPS の URL を、アプリ内のブラウザで開きます。 ボタン操作の中で呼び出す必要があります。http は開けません。
- `browser.openExternal`（browser.open・ボタン操作が必要）: 指定した HTTPS の URL を、Safari など外部のブラウザで開きます。 ボタン操作の中で呼び出す必要があります。
- `map.directions`（権限不要）: 地図アプリで、指定した場所（latitude, longitude, name）までの経路を開きます。mode は walking / driving / transit です。
- `host.navigate`（host.navigate）: CIT Hub 内の画面（時間割・ToDo・学内サービスなど）へ移動します。kind と value で行き先を指定します（host.navigate 権限）。
- `host.registerAction`（host.navigate）: CIT Hub 内に、この拡張機能から開けるクイックアクションを登録します。id, title, route を渡します（最大8件）。
- `host.registerShortcut`（host.navigate）: CIT Hub のショートカット（拡張機能から素早く開く入口）を登録します。Android ではランチャーのショートカットにもなります。
- `extension.route`（権限不要）: 他の拡張機能を調べたり、開いたり、リンクを作ったりします（action: lookup|open|request|link）。
- `search.registerItems`（extensions.read）: CIT Hub の検索や端末の検索に、この拡張機能のデータ（items）を登録します。
- `search.removeItems`（extensions.read）: 検索に登録したデータを、ids を指定して取り除きます。
- `widget.define`（権限不要）: CIT Hub 内のウィジェットの表示内容を登録します。ホーム画面の OS ウィジェットではありません。
- `widget.reload`（権限不要）: 登録したウィジェット（id を指定）の表示を更新します。

### 権限・アプリ情報

権限の状態を調べて必要に応じて要求したり、CIT Hub のバージョンや動作環境を確認したりします。機能が使えない端末で画面を切り替えるときに使います。

- `permissions.status`（権限不要）: 権限の状態（granted / denied / prompt / undeclared / unsupported）を返します。「カメラが許可されていないので設定を案内する」といった分岐に使います。
- `permissions.request`（the requested permission・ボタン操作が必要）: OS の許可（カメラ・位置情報・通知など）を、利用者に求めます。 ボタン操作の中で呼び出す必要があります。
- `permissions.openSettings`（settings.open）: OS の設定アプリを開きます。許可を拒否された利用者に、変更を案内するときに使います（settings.open 権限）。
- `app.version`（権限不要）: 拡張機能（自分自身）のバージョンを返します。
- `app.extensionId`（権限不要）: この拡張機能の ID を返します。
- `app.environment`（権限不要）: 開発版（development）か公開版（production）かを返します。
- `app.hostVersion`（権限不要）: 動作している CIT Hub の Host API のバージョン番号を返します。
- `app.capabilities`（権限不要）: この拡張機能がいま呼び出せる操作の名前を、すべて返します。
- `capabilities.has`（権限不要）: 指定した操作（name）が、いま使えるかを true/false で返します。新しい機能を使う前に確認します。
- `auth.tokenStatus`（権限不要）: CIT Hub のログイン状態を返します（トークンそのものは渡されません）。
- `auth.logout`（権限不要）: 認証状態を「未認証」として返します。CIT Hub のアカウント自体からはログアウトされません。
- `analytics.event`（analytics.collect）: 固定名のイベントを1件記録します。保存されるのは、拡張機能ごとの日別の件数だけで、ユーザーや端末は特定されません（analytics.collect 権限）。

### 通信

承認された接続先との通信、ファイルの送受信、WebSocket、通信状態の監視です。接続先と network.fetch 権限をアプリ内で設定し、審査で承認される必要があります。HTML から直接 fetch は使えません。

- `network.fetch`（network.fetch・ボタン操作が必要）: アプリ内の権限設定で承認された接続先へ、HTTPS でリクエストします。 接続先の宣言と審査が必要です。HTML から直接 fetch は使えません。
- `network.status`（network.status）: 端末がネットワークに接続しているか、Wi-Fi か回線かを返します。
- `network.watch`（network.status）: Wi-Fi・回線・オフラインの切り替わりを、イベントで受け取り始めます。オフライン表示などに使います。
- `network.unwatch`（network.status）: network.watch で始めた、通信状態の変化の通知を止めます。
- `network.uploadFile`（network.fetch + files.storage・ボタン操作が必要）: 選んだファイルを、承認された接続先へ送ります。
- `network.downloadFile`（network.fetch + files.storage・ボタン操作が必要）: 承認された接続先からファイルを受け取り、拡張機能専用の領域に保存します。
- `network.websocket.connect`（network.fetch・ボタン操作が必要）: 承認された接続先と WebSocket でつなぎます。
- `network.websocket.send`（network.fetch・ボタン操作が必要）: つないだ WebSocket にメッセージを送ります。
- `network.websocket.close`（network.fetch・ボタン操作が必要）: WebSocket の接続を閉じます。

### 拡張機能サーバー

拡張機能ごとに分離された、サーバー上の保存領域と処理です。複数の端末で同じデータを使いたいときや、定期的な処理をしたいときに使います。宣言した権限（cloud.storage / server.functions）と審査が必要で、保存データは暗号化されます。

- `cloud.user.get`（cloud.storage）: ユーザー専用のクラウド領域から、値を取り出します（複数端末で共有されます）。
- `cloud.user.set`（cloud.storage）: ユーザー専用のクラウド領域に、値を保存します。
- `cloud.user.delete`（cloud.storage）: ユーザー専用のクラウド領域の値を、消します。
- `server.kv.get`（cloud.storage）: 拡張機能のサーバー上のキー・バリュー保存から、値を取り出します。
- `server.kv.set`（cloud.storage）: サーバー上のキー・バリュー保存に、値を書き込みます。expectedRevision で、他の端末の更新との衝突を防ぎます。
- `server.kv.delete`（cloud.storage）: サーバー上のキー・バリュー保存から、値を消します。
- `server.db`（cloud.storage）: 拡張機能専用のサーバー上のデータベースを、action（insert / query / update / delete / transaction）で操作する汎用の入口です。
- `server.db.insert`（cloud.storage）: データベースにレコードを1件追加します（1件16KiBまで）。
- `server.db.query`（cloud.storage）: データベースからレコードを検索します（filters、limit、cursor でページ送り）。
- `server.db.update`（cloud.storage）: レコードを更新します。expectedRevision で、他の端末の更新との衝突を防ぎます。
- `server.db.delete`（cloud.storage）: データベースのレコードを1件、id を指定して削除します。expectedRevision で、他の端末の更新との衝突を防ぎます。
- `server.db.transaction`（cloud.storage）: 複数の追加・更新・削除を、まとめて1回の処理として行います（1〜32件）。
- `server.data`（権限不要）: 拡張機能のサーバー上のデータを扱う汎用の入口です（action と value）。
- `server.collaboration`（権限不要）: 複数の利用者が共有するデータ（グループでの共同利用）を扱います。
- `server.files`（server.functions or cloud.storage）: サーバー上のファイル領域（暗号化）を、list / get / put / delete で扱います。1ファイル256KiB、1領域5MiB・100ファイルまでです。
- `server.function`（server.functions）: 審査で承認された、拡張機能サーバー上の関数（name）を実行して結果を受け取ります。
- `server.cron`（権限不要）: 定期実行の登録・解除・状態確認を、action で行う汎用の入口です。
- `server.cron.register`（server.functions・ボタン操作が必要）: 承認済みのサーバー関数を、一定の間隔（900秒以上）で定期実行するように登録します。 ボタン操作の中で呼び出す必要があります。実行は、サーバーの都合による目安の間隔です。
- `server.cron.unregister`（server.functions・ボタン操作が必要）: server.cron.register で登録した定期実行を、解除して止めます。 ボタン操作の中で呼び出す必要があります。
- `server.cron.status`（server.functions）: 定期実行の登録状態と、次回の実行予定を返します。

<!-- GENERATED API OPERATIONS END -->
