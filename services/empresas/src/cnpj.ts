/** Confere o formato e os dígitos verificadores, também no alfanumérico. */
export function isValidCnpj(cnpj: string) {
  if (!/^[A-Z0-9]{12}\d{2}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj))
    return false;
  const digit = (base: string) => {
    let weight = 2;
    let sum = 0;
    for (let index = base.length - 1; index >= 0; index--) {
      // regra da Receita: o valor de cada caractere é o código ASCII menos 48
      sum += (base.charCodeAt(index) - 48) * weight;
      weight = weight === 9 ? 2 : weight + 1;
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  const first = digit(cnpj.slice(0, 12));
  return cnpj.endsWith(`${first}${digit(cnpj.slice(0, 12) + first)}`);
}
