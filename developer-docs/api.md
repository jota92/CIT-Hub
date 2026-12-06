# CIT Hub Web App API

> CIT Hub拡張機能の画面はローカルHTML Web Appで作成します。
> 拡張機能本体はHTML Web Appとして提出します。APIリファレンスの機械可読データ形式は、提出ファイル形式とは別の開発者向け資料です。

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

## 1. HTMLの作成と提出

HTMLにCSSとJavaScriptを記載し、CIT Hubアプリの「拡張機能をアップロード」からHTMLファイルを選択するか、HTML本文を貼り付けてください。アプリ内で名前、バージョン、説明、権限を設定して下書きを保存し、本人用プレビューで確認してから審査へ提出します。HTMLは300KB以内です。

## 2. HTMLの安全境界

ローカルWebViewで実行される未信頼コードとして検査されます。次は禁止です。

- 外部スクリプト、外部CSS、外部画像、iframe、任意URL遷移
- `fetch`、`XMLHttpRequest`、WebSocket、EventSource、Service Worker
- `eval`、`Function`、動的`import`、任意のネイティブコード
- Portal/Manabaのパスワード、OTP秘密鍵、Cookie、セッショントークンの取得
- 他ユーザーのデータや管理者データの取得

画面は標準DOM、CSS、SVG、Canvas、Web Animationsで作成できます。Claude生成では、セマンティックHTML、ライト/ダーク対応、レスポンシブ配置、アクセシビリティ、`prefers-reduced-motion`を必須とします。

## 3. CIT Hubブリッジ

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

| operation | 必要な権限 | 用途 |
|---|---|---|
| `cit.timetable.today` / `tomorrow` / `week` | `timetable.read` | 今日・明日・週の時間割 |
| `cit.timetable.current` / `next` | `timetable.read` | 授業中・次の授業 |
| `cit.courses.list` / `get` / `search` | `timetable.read` | 履修授業 |
| `cit.assignments.list` / `pending` / `overdue` / `dueSoon` | `assignments.read` | 課題状況 |
| `cit.todo.list` | `todos.read` | ToDo |
| `cit.courseNotes.list` / `get` | `courseNotes.read` | 授業メモ |
| `cit.calendar.weekNumber` | `calendar.read` | 学年情報 |

### 端末機能

| operation | 必要な権限 | 条件 |
|---|---|---|
| `permissions.status` / `permissions.request` | 対象権限 | OS権限の確認・要求。ユーザー操作が必要 |
| `camera.available` / `camera.capture` | `camera.use`, `files.selection.read` | 撮影はユーザー操作から実行。動画は`microphone.use`も必要 |
| `camera.scan` / `scanner.document` | `camera.use`、文書スキャンは`files.storage` | QR・バーコード・PDFスキャン。ユーザー操作が必要 |
| `photos.save` | `photos.user`, `files.user`, `files.selection.read` | 写真の選択・保存。保存前にOS確認を表示 |
| `audio.record` / `audio.stopRecording` | `microphone.use`, `files.selection.read` | 録音はユーザー操作から実行 |
| `sensors.read` | `sensors.motion` | 加速度・ジャイロ・磁気・姿勢。読み取りはユーザー操作から実行 |
| `device.info` / `permissions.status` / `permissions.request` | 対象権限 | OS・端末Capabilityの限定情報と権限状態 |
| `browser.openExternal` | `browser.open` | HTTPS URLのみ。ユーザー操作が必要 |
| `notification.schedule` | `notifications.schedule` | 通知権限とユーザー操作が必要 |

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

撮影・選択したファイルは`files.selection.read`で読み取り、`photos.save`で写真フォルダへ保存できます。端末内のユーザー情報は`profile.read`、`settings.read`、`extensions.read`、`timetable.read`、`assignments.read`など、必要な権限をmanifestに宣言した場合だけ取得できます。パスワード、OTP秘密鍵、Cookie、セッショントークン、他ユーザー情報は取得できません。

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

審査ではmanifest、HTML、権限、外部通信、データ範囲、エラー処理を検査します。審査前の下書きは作成者の端末だけで動作確認できます。公開版は承認後に配布されます。更新版もWeb App形式で提出します。

## 7. エラー

代表的なエラーコードは`permission_denied`、`user_action_required`、`unsupported`、`network_error`、`not_found`、`rate_limited`、`storage_error`、`validation_error`、`host_update_required`です。エラーコードを画面へ表示し、再試行・権限設定・ユーザー操作など次の手順を案内してください。

詳細なoperation、引数、戻り値、対応OSは、このAPIリファレンスと配布されるSDKの`API.md`を参照してください。
