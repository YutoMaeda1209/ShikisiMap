import Link from "@mui/material/Link";
import IssuesLink from "./IssuesLink";
import LegalPage from "./LegalPage";

const sections = [
  {
    heading: "はじめに",
    body: (
      <p>
        ShikisiMap (以下「本サイト」) は、YutoMaeda1209 (以下「運営者」) が個人で運営する、敷嶋てとらさんの非公式ファンサイトです。このページでは、本サイトが扱う情報とその使い方を説明します。
      </p>
    ),
  },
  {
    heading: "取得する情報",
    body: (
      <>
        <p>地図とスポットは、ログインしなくても見られます。Googleでログインすると、次の情報をサーバーに保存します。</p>
        <ul>
          <li>Googleアカウントの識別子 (Googleが割り当てる、アカウントごとの番号)</li>
          <li>表示名 (最初のログイン時にGoogleアカウントの名前を設定します。後から変更できます)</li>
          <li>訪問済みにしたスポットと、その記録日時</li>
          <li>訪問記録を公開するかどうかの設定</li>
          <li>ログイン状態を保つための情報 (ログイン日時、有効期限など)</li>
        </ul>
        <p>
          Googleのログイン画面では、名前やプロフィール写真などの基本的なプロフィールの提供に同意を求めますが、保存するのは識別子と名前だけです。メールアドレスとパスワードは取得しません。
        </p>
        <p>
          このほか、ログインの有無にかかわらず、不具合の調査や不正な利用への対応のために、IPアドレス、アクセス日時、アクセス先などをサーバーのログに記録します。
        </p>
      </>
    ),
  },
  {
    heading: "位置情報",
    body: (
      <p>
        ブラウザで許可すると、現在地を地図に表示します。現在地は端末の中だけで使い、本サイトのサーバーには送信しません。ただし、現在地の周辺の地図を表示するために、その範囲の地図画像をOpenStreetMapから読み込みます。
      </p>
    ),
  },
  {
    heading: "利用目的",
    body: (
      <>
        <p>取得した情報は、次の目的だけに使います。広告や、利用者の行動の分析には使いません。</p>
        <ul>
          <li>ログインした利用者を識別し、訪問記録を保存、表示するため</li>
          <li>利用者が公開を選んだ場合に、訪問記録を共有するため</li>
          <li>不具合や不正な利用に対応し、本サイトを維持するため</li>
        </ul>
      </>
    ),
  },
  {
    heading: "情報の公開と第三者への提供",
    body: (
      <>
        <p>
          訪問記録は、初期設定では公開されません。「共有」で公開すると、リンクを知っている人が、表示名と訪問済みのスポットを見られるようになります。リンクをSNSなどに投稿すると、表示名と達成率の画像も表示されます。いつでも非公開に戻せますが、投稿先のサービスが保存した画像は残ることがあります。
        </p>
        <p>
          Googleから取得した情報を含め、利用者の情報を販売することはありません。上の公開設定による場合と法令に基づく場合を除き、第三者に提供しません。ただし、本サイトの運用のために、次のサービスを利用しています。
        </p>
        <ul>
          <li>Cloudflare: 本サイトとの通信の中継と、データベースのバックアップの保管 (バックアップは暗号化してから保存します)</li>
        </ul>
      </>
    ),
  },
  {
    heading: "外部サービスへの通信",
    body: (
      <>
        <p>
          本サイトを表示すると、ブラウザが次のサービスに直接接続し、IPアドレスなどが送信されます。送信された情報は、各サービスのプライバシーポリシーに従って扱われます。
        </p>
        <ul>
          <li>
            <Link href="https://osmfoundation.org/wiki/Privacy_Policy" target="_blank" rel="noopener noreferrer">
              OpenStreetMap
            </Link>
            : 地図の画像
          </li>
          <li>
            <Link href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
              Google
            </Link>
            : YouTubeのサムネイルと動画、ログイン
          </li>
        </ul>
      </>
    ),
  },
  {
    heading: "Cookie",
    body: (
      <p>
        ログインの処理とログイン状態の維持に必要なCookieだけを使います。ログイン状態の有効期限は30日です。YouTubeの動画を再生した場合などに、外部サービスが独自にCookieなどを使うことがあります。
      </p>
    ),
  },
  {
    heading: "保存期間と削除",
    body: (
      <>
        <p>
          アカウントの情報と訪問記録は、削除の依頼を受けるまで保存します。訪問記録は、本サイト上でいつでも取り消せます。
        </p>
        <p>
          アカウントの削除を希望する場合は、<IssuesLink />
          で連絡してください。本人であることを確認するため、表示名の一時的な変更などをお願いすることがあります。Issueは誰でも見られるので、個人情報は書かないでください。
        </p>
        <p>削除した情報も、バックアップには最長で約1年間残ります。</p>
        <p>
          本サイトによるGoogleアカウントへのアクセスは、
          <Link href="https://myaccount.google.com/connections" target="_blank" rel="noopener noreferrer">
            Googleアカウントの設定
          </Link>
          から取り消せます。取り消しても、本サイトに保存した情報は削除されません。
        </p>
      </>
    ),
  },
  {
    heading: "変更",
    body: <p>内容を変更した場合は、このページに掲載し、最終更新日を改めます。</p>,
  },
  {
    heading: "問い合わせ先",
    body: <p>運営者: YutoMaeda1209 (<IssuesLink />)</p>,
  },
];

function PrivacyPage() {
  return <LegalPage title="プライバシーポリシー" updatedOn="2026年12月25日" sections={sections} />;
}

export default PrivacyPage;
