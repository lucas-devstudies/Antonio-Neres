import { Check } from "lucide-react";
import Link from "next/link";

export function CardCourse() {
    const bundles = [
  {
    id: "ONLINE",
    name: "Método AN On-line",
    benefits: [
      { title: "Plataforma método an", text: "Acesso aos conteúdos das listas + chat direto com professores"},
      { title: "Plataforma estuda.com", text: "Acesso completo às listas de exercícios"},
      { title: "Aula", text: "Suporte pedagógico"},
    ],
    price: "R$ 299,00",
  },
  {
    id: "PRESENTIAL",
    name: "Método AN Presencial",
    benefits: [
      {title: "Plataforma método an", text: "Acesso completo aos conteúdos das listas + chat direto com professores"},
      {title: "Plataforma estuda.com", text: "Acesso completo às listas de exercícios"},
      {title: "Aula presencial semana",text: "1 encontro presencial por semana focado em sanar dúvidas e resolver os exercícios mais difíceis das listas."},
      {title: "Listas impressas", text: "1 encontro presencial por semana focado em sanar dúvidas e resolver os exercícios mais difíceis das listas."},
    ],
    price: "R$ 599,00",
  },
  {
    id: "PRESENTIAL_PREMIUM",
    name: "Método AN Presencial Premium",
    benefits: [
      {title: "Plataforma método an", text: "Acesso completo de conteúdos das listas, chat para tirar dúvidas diretamente com os professores + chat direto com professores"},
      {title: "Plataforma estuda.com",text: "Acesso a milhares de questões e listas personalizadas para treinar seu desempenho"},
      {title: "Aulas presenciais semanais", text: "Uma aula presencial por semana, sobre as dificuldades nas listas"},
      {title: "Correção de redação", text: "4 correções por mês (1 por semana) com correção detalhada"},
      {title: "Listas impressas", text: "Todas as listas de exercícios impressas e organizadas para o seu estudo diário"},
    ],
    price: "R$ 899,00",
  },
];
    return (
        <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-4">
            {bundles.map((bundle) => {
                return (
                    <div
                        key={bundle.id}
                        className={"w-full flex flex-col gap-4 items-center rounded-lg p-4 justify-between transition-shadow bg-background border-input drop-shadow-sm drop-shadow-green-500 "+ (bundle.id==="PRESENTIAL" ? "border-primary border-2 shadow-md" : "border-input hover:shadow-sm")}>
                        <div className="flex items-center flex-col">
                            <h3 className="text-2xl font-semibold text-primary text-center">
                                {bundle.name}
                            </h3>
                        </div>

                        <div className="flex w-full flex-col h-full">
                            {bundle.benefits.map((benefit, index) => (
                                <div key={index} className="w-full flex flex-row items-start mt-2.5 gap-2.5">
                                <span className="flex items-center justify-center w-6 h-6 shrink-0 rounded-full bg-primary text-white mt-0.5">
                                    <Check className="w-3.5 h-3.5" />
                                </span>
                                <div>
                                    <h4 className="text-sm font-semibold text-foreground">
                                    {benefit.title}
                                    </h4>
                                    <p className="text-sm text-foreground/70 leading-snug">
                                    {benefit.text}
                                    </p>
                                </div>
                                </div>
                            ))}
                        </div>
                        <p className="text-sm text-foreground w-full text-center pt-2">
                            <span className="font-bold">Investimento:</span>{" "}
                            <span className="font-bold text-primary">{bundle.price}</span>{" "}
                            <span className="text-foreground/70">válido por 3 meses</span>
                        </p>

                        <div className="flex w-full justify-between gap-4">
                            <Link href={'/cadastro'} type="button" className="bg-primary text-white text-center font-medium px-4 py-2 rounded-full hover:bg-primary/90 transition-colors w-full cursor-pointer">
                                Comprar
                            </Link>
                        </div>
                    </div>
                );
            })}
        </div>
    )
}