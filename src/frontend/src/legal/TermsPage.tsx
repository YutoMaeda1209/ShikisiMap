import Link from "@mui/material/Link";
import IssuesLink from "./IssuesLink";
import LegalPage from "./LegalPage";

const sections = [
  {
    heading: "はじめに",
    body: (
      <p>
        この利用規約は、YutoMaeda1209 (以下「運営者」) が個人で運営するShikisiMap (以下「本サイト」) の利用条件を定めるものです。本サイトを利用した時点で、この規約に同意したものとみなします。
      </p>
    ),
  },
  {
    heading: "本サイトについて",
    body: (
      <p>
        本サイトは、敷嶋てとらさんの動画で紹介されたスポットをまとめた、非公式のファンサイトです。敷嶋てとらさん本人、所属先、掲載しているスポットとは関係ありません。無料で利用できます。
      </p>
    ),
  },
  {
    heading: "アカウント",
    body: (
      <p>
        訪問記録の保存には、Googleアカウントでのログインが必要です。取得する情報とその扱いは、
        <Link href="/privacy.html">プライバシーポリシー</Link>
        を見てください。
      </p>
    ),
  },
  {
    heading: "禁止事項",
    body: (
      <>
        <p>次の行為を禁止します。</p>
        <ul>
          <li>法令や公序良俗に反する行為</li>
          <li>表示名に、他人になりすます内容や、他人を傷つける内容を使うこと</li>
          <li>スポット、近隣の住民、敷嶋てとらさん、ほかの利用者などに迷惑をかける行為</li>
          <li>不正アクセスや、過度な負荷をかけるなど、本サイトの運営を妨げる行為</li>
        </ul>
        <p>違反があった場合、運営者は予告なくアカウントの利用を止めたり、削除したりすることがあります。</p>
      </>
    ),
  },
  {
    heading: "スポットを訪れるとき",
    body: (
      <p>
        営業時間や定休日、立ち入りの可否などは、事前に公式の情報で確認し、現地のルールとマナーを守ってください。本サイトの操作は、運転中や歩行中を避け、安全な場所で行ってください。
      </p>
    ),
  },
  {
    heading: "権利",
    body: (
      <p>
        動画、サムネイル、名称などの権利は、それぞれの権利者に帰属します。地図のデータは
        <Link href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
          OpenStreetMap
        </Link>
        のものです。本サイトのソースコードは
        <Link href="https://github.com/YutoMaeda1209/ShikisiMap" target="_blank" rel="noopener noreferrer">
          GitHub
        </Link>
        で、MITライセンスで公開しています。権利者からの掲載内容の修正や削除の依頼は、<IssuesLink />で受け付けます。
      </p>
    ),
  },
  {
    heading: "免責",
    body: (
      <>
        <p>
          スポットの情報の正確さや、本サイトがいつでも使えること、訪問記録が失われないことは保証しません。本サイトの利用によって生じた損害について、運営者の故意または重大な過失による場合を除き、運営者は責任を負いません。
        </p>
        <p>本サイトは、予告なく内容を変更したり、公開を終了したりすることがあります。</p>
      </>
    ),
  },
  {
    heading: "規約の変更",
    body: (
      <p>
        必要に応じて、この規約を変更することがあります。変更した場合は、このページに掲載し、最終更新日を改めます。
      </p>
    ),
  },
  {
    heading: "準拠法",
    body: <p>この規約は、日本法に従って解釈します。</p>,
  },
  {
    heading: "問い合わせ先",
    body: <p>運営者: YutoMaeda1209 (<IssuesLink />)</p>,
  },
];

function TermsPage() {
  return <LegalPage title="利用規約" updatedOn="2026年12月25日" sections={sections} />;
}

export default TermsPage;
