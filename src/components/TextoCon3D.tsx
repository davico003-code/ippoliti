// "3D" siempre en Poppins y en negrita (David, 30-dic-2026): en Raleway el 3 es
// una cifra antigua y queda más abajo que las letras. En la ficha para compartir
// (verficha.casa) no hay Poppins: `inherit` deja la letra de esa página.
export default function TextoCon3D({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/(3D)/).map((parte, i) =>
        parte === '3D' ? (
          <span key={i} style={{ fontFamily: 'var(--font-poppins, inherit)', fontWeight: 700 }}>3D</span>
        ) : (
          parte
        ),
      )}
    </>
  )
}
