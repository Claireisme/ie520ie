import dataSources from "@/data/seed/data-sources.seed.json";

export default function DataSourcesPage() {
  return (
    <main className="content-page">
      <h1>数据来源</h1>
      <p>
        当前 MVP 使用 baseline_v0 评分脚手架。它用于验证数据管线，不应被解读为完整官方犯罪数据产品。
      </p>
      <section className="source-list">
        {dataSources.map((source) => (
          <article className="source-item" key={source.id}>
            <h2>{source.name}</h2>
            <p>{source.notes}</p>
            <dl>
              <div>
                <dt>Coverage</dt>
                <dd>{source.coverage}</dd>
              </div>
              <div>
                <dt>License</dt>
                <dd>{source.license}</dd>
              </div>
            </dl>
            <a href={source.url}>{source.url}</a>
          </article>
        ))}
      </section>
    </main>
  );
}
