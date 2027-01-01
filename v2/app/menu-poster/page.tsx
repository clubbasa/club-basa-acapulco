export default function MenuPosterMuestra() {
  const items = [
    { name: "Desayuno completo", desc: "Malteada + té + aloe", price: "$100", emoji: "🥤" },
    { name: "Panquecito", desc: "Recién hecho", price: "$25", emoji: "🧁" },
    { name: "Six panquecitos", desc: "Para compartir", price: "$150", emoji: "🎁" },
    { name: "Crepa", desc: "Dulce y ligera", price: "$90", emoji: "🍓" },
    { name: "Waffle", desc: "Con fruta", price: "$90", emoji: "🧇" },
  ];
  return (
    <main style={{minHeight:"100vh",background:"linear-gradient(160deg,#ecfdf5,#fff7ed)",fontFamily:"system-ui,sans-serif",padding:20,color:"#14532d"}}>
      <section style={{maxWidth:980,margin:"0 auto"}}>
        <p style={{letterSpacing:3,fontWeight:800}}>CLUB DE NUTRICIÓN BASA · ACAPULCO</p>
        <h1 style={{fontSize:"clamp(44px,9vw,92px)",lineHeight:.9,margin:"10px 0"}}>MENÚ<br/><span style={{color:"#16a34a"}}>QUE SE ANTOJA</span></h1>
        <p style={{fontSize:20}}>Muestra estilo póster cafetería. Precios confirmados para revisión.</p>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:16,marginTop:24}}>
          {items.map(i=>(
            <article key={i.name} style={{background:"white",borderRadius:28,padding:22,boxShadow:"0 18px 40px rgba(20,83,45,.15)"}}>
              <div style={{fontSize:52}}>{i.emoji}</div>
              <h2 style={{fontSize:30,margin:"8px 0"}}>{i.name}</h2>
              <p>{i.desc}</p>
              <strong style={{fontSize:44,color:"#15803d"}}>{i.price}</strong>
            </article>
          ))}
        </div>
        <div style={{marginTop:24,background:"#14532d",color:"white",borderRadius:28,padding:22,display:"flex",flexWrap:"wrap",gap:12,justifyContent:"space-between"}}>
          <span>Av. Cuauhtémoc 322, Col. Garita</span>
          <a href="https://wa.me/527445887237" style={{color:"#bbf7d0",fontWeight:800}}>WhatsApp 744 588 7237</a>
          <a href="/cotiza-envio" style={{color:"#bbf7d0",fontWeight:800}}>Cotiza envío</a>
        </div>
      </section>
    </main>
  );
}
