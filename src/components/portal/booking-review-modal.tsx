"use client";
import { Modal } from "@/components/ui/modal";

type Item={id:string;name:string;amount:string};
export function BookingReviewModal({open,onClose,onConfirm,court,date,time,duration,client,items,total,pending,disabled,requiresPayment,message}:{open:boolean;onClose:()=>void;onConfirm:()=>void;court:string;date:string;time:string;duration:string;client:string;items:Item[];total:string;pending:boolean;disabled:boolean;requiresPayment:boolean;message:string}){
 return <Modal title="Revise sua reserva" open={open} onClose={()=>{if(!pending)onClose();}} width="tw:max-w-[520px]" fixedSize heightClassName="tw:h-[min(620px,calc(100dvh_-_32px))]!" footer={<div className="tw:grid tw:gap-3"><div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2"><span className="tw:text-sm tw:text-[#202c3c]">Valor total</span><output aria-label="Valor total da reserva" className="tw:text-xl tw:font-medium tw:tabular-nums tw:text-[#087443]">{total}</output></div><button type="button" onClick={onConfirm} disabled={pending||disabled} aria-busy={pending} className="tw:flex tw:min-h-11 tw:w-full tw:cursor-pointer tw:items-center tw:justify-center tw:rounded-[5px] tw:border-0 tw:bg-[#087443] tw:px-4 tw:py-2 tw:text-sm tw:font-normal tw:text-white tw:hover:bg-[#065b35] tw:disabled:cursor-not-allowed tw:disabled:opacity-60">{pending?"Enviando reserva…":requiresPayment?"Ir para pagamento":"Solicitar reserva"}</button><button type="button" data-booking-edit disabled={pending} onClick={onClose} className="tw:min-h-11 tw:w-full tw:cursor-pointer tw:rounded-[5px] tw:border tw:border-[#c7d8ec] tw:bg-white tw:px-3 tw:py-2 tw:text-sm tw:font-normal tw:text-[#202c3c] tw:hover:bg-[#f3f5f7] tw:disabled:opacity-60">Alterar horário ou serviços</button></div>}>
  <section aria-label="Revisão da reserva" className="tw:grid tw:min-w-0 tw:gap-4 tw:text-[#202c3c]">
    <div className="tw:min-w-0 tw:border-b tw:border-[#d8e5e9] tw:pb-4">
      <p className="tw:m-0 tw:mb-1 tw:text-xs tw:text-[#52627a]">Quadra</p>
      <p className="tw:m-0 tw:break-words tw:text-[22px] tw:font-semibold tw:leading-tight tw:text-[#174983]">{court}</p>
      <p className="tw:m-0 tw:mt-3 tw:break-words tw:text-base tw:font-medium">{date.charAt(0).toUpperCase() + date.slice(1)}</p>
      <dl className="tw:m-0 tw:mt-3 tw:grid tw:grid-cols-[minmax(0,1fr)_auto] tw:gap-3">
        <div><dt className="tw:text-xs tw:text-[#52627a]">Horário</dt><dd className="tw:m-0 tw:mt-1 tw:text-lg tw:font-semibold tw:tabular-nums">{time}</dd></div>
        <div className="tw:border-l tw:border-[#c7d8ec] tw:pl-3"><dt className="tw:text-xs tw:text-[#52627a]">Duração</dt><dd className="tw:m-0 tw:mt-1 tw:text-lg tw:font-medium">{duration}</dd></div>
      </dl>
    </div>
    <div><p className="tw:m-0 tw:text-xs tw:text-[#52627a]">Reserva para</p><p className="tw:m-0 tw:mt-1 tw:break-words tw:text-sm">{client}</p></div>
    <ul aria-label="Valores da reserva" className="tw:m-0 tw:grid tw:list-none tw:gap-3 tw:border-t tw:border-[#d8e5e9] tw:px-0 tw:pt-4">{items.map(item=><li key={item.id} className="tw:grid tw:min-w-0 tw:grid-cols-[minmax(0,1fr)_auto] tw:gap-3 tw:text-sm"><span className="tw:break-words">{item.name}</span><span className="tw:tabular-nums">{item.amount}</span></li>)}</ul>
    {message?<p role="alert" className="tw:m-0 tw:text-sm tw:text-red-700">{message}</p>:null}
  </section>
 </Modal>;
}
