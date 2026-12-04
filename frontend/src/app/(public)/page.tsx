import { CardCourse } from "@/components/cardCourse";
import { Footer } from "@/components/footer";
import InfiniteSlider from "@/components/infiniteSlider";
import Navbar from "@/components/Navbar";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardDescription, CardTitle } from "@/components/ui/card";
import { cn } from "cn";
import Image from "next/image";
import Link from "next/link";


interface Cards{
  img:string;
  alt:string;
  title:string;
  description:string;
}

export default function Home() {

  const listCards:Cards[]= [
    {img:"/assets/aprovados.svg",alt:"imagem de um papel",title:"+1000 aprovados",description:"Centenas de alunos já conquistaram sua vaga na universidade com a nossa metodologia"},
    {img:"/assets/historia.svg",alt:"imagem de um chapéu",title:"+20 anos de história",description:"Mais de duas décadas preparando estudantes para os principais vestibulares"},
    {img:"/assets/am.svg",alt:"imagem de um papel",title:"Foco no Amazonas",description:"Conteúdo e estratégia pensados para os vestibulares do Amazonas"},
    {img:"/assets/metodologia.svg",alt:"imagem de um papel",title:"Metodologia focada",description:"Estude exatamente o que mais cai no vestibular, sem perder tempo"},
  ]
  
  return (
    <div className="flex flex-col min-h-screen w-full bg-white dark:bg-black items-center">
      <Navbar />
      <main className="flex-1 w-full h-auto max-w-[1920px] pb-12 flex flex-col gap-12 items-center sm:items-start">
        <section
          className="flex-1 min-h-svh w-full flex flex-row bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: "url('/assets/cursinho.png')" }}>
            <div className="flex w-full min-h-svh bg-linear-to-r from-black/75 via-black/60 to-black/35">
              <div className="flex w-full md:max-w-[48%] lg:max-w-[42%] px-6 sm:px-8 md:px-12 py-10 flex-col items-start justify-center gap-4">
                <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-white text-start w-full">
                  Método AN
                </h1>

                <p className="text-lg sm:text-xl md:text-2xl text-white/90 leading-relaxed text-start">
                  Preparatório online focado no vestibular e pensado em você! A qualidade do{" "}
                  <span className="text-primary font-bold">AN</span> para o{" "}
                  <span className="text-primary font-bold">AM</span>.
                </p>

                <div className="flex flex-wrap w-full justify-start items-center mt-2 gap-3">
                  <Link className={cn(buttonVariants({ variant: "default" }))} href="/cadastro">Fazer parte</Link>
                  <Link className={cn(buttonVariants({ variant: "outline" }))} href="#planos">Saber mais</Link>
                </div>
              </div>
            </div>
          </section>
        <section className="w-full px-4  flex md:flex-row flex-col-reverse gap-6 items-center">
          <div className="w-full flex flex-col justify-between gap-6">
            <h1 className="text-2xl">Escolha seu <span className="text-primary font-bold">PLANO</span></h1>
            <div className="w-full">
              <CardCourse/>
            </div>
          </div>
        </section>
        <section className="max-h-fit w-full py-2 m-0 bg-white border-y-4 border-primary">
          <InfiniteSlider />
        </section>
        <section className="w-full px-4  flex md:flex-row flex-col-reverse gap-6 items-center">
          <div className="w-full flex flex-col justify-between gap-6">
            <div>
              <h2 className="md:text-left text-center text-primary text-xl font-bold uppercase">
                Centro Educacional Antonio Neres
              </h2>
              <p className="mt-2 font-light text-xl text-foreground/90">
                Preparamos estudantes para os vestibuladores em nível nacional e estadual. Honrando tudo o que estabelecemos ao nosso alcance, sempre estimulando o melhor de nossos colaboradores, demonstrando ao longo de nossa história, que os nosso alunos podem alcançar os seus <span className="text-primary font-bold">sonhos</span>.
              </p>
            </div>
            <div>
              <h3 className="text-primary font-bold text-lg md:text-xl">
                Prepare-se para o vestibular com quem aprova há mais de 20 anos
              </h3>
              <div className="flex max-w-full flex-row mt-4 gap-2">
                <Link className={cn(buttonVariants({variant:"default"}),' px-4 rounded-full')} href={'/cadastro'}>Fazer parte</Link>
                <Link className={cn(buttonVariants({variant:"outline_primary"}),' px-4 rounded-full')} href={'https://www.pvantonioneres.com/'}>Saber mais</Link>
              </div>
            </div>
          </div>
          <div className="w-full aspect-video rounded-xl overflow-hidden shadow-lg">
            <iframe 
              className="w-full h-full" 
              src="https://www.youtube.com/embed/hlghnx83qYs?si=ynyb0E4sscHRSjVY" 
              title="YouTube video player" 
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            />
          </div>
        </section>
        <section className="w-full px-4  grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
          {listCards.map((item) => (
            <Card key={item.title} className="p-4 flex flex-col items-center justify-center rounded-md border-input drop-shadow-sm drop-shadow-green-500">
              <CardAction className="flex w-full items-center justify-center">
                <Image className="flex" width={48} height={48} alt={item.alt} src={item.img} />
              </CardAction>
              <CardTitle className="font-bold text-lg">{item.title}</CardTitle>
              <CardDescription>{item.description}</CardDescription>
            </Card>
          ))}
        </section>
      </main>
      <Footer/>
    </div>
  );
}
