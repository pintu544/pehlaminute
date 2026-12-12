import type { Metadata } from "next";
import { GuideCard } from "../../components/guide-card";
import { Bi } from "../../components/chrome";
import { Icon } from "../../components/icons";

export const metadata: Metadata = { title: "Bystander guide" };

const steps = [
  ["पहले अपनी सुरक्षा देखें", "देखें कि ट्रैफ़िक, आग या बिजली से खतरा तो नहीं। सुरक्षित हो तभी घायल के पास जाएँ।", "Check for moving traffic, fire or electrical hazards before approaching."],
  ["मदद के लिए कॉल करें", "112 या 108 मिलाएँ। फ़ोन स्पीकर पर रखें और ऑपरेटर के निर्देश सुनें।", "Call 112 or 108, put the phone on speaker, and follow the dispatcher’s instructions."],
  ["हेलमेट लगा रहने दें", "घायल को हिलाने से बचें। आपात देखभाल के लिए ऑपरेटर कहे, तभी हेलमेट उतारें। यदि साँस सामान्य नहीं है, तो तुरंत ऑपरेटर को बताएँ और CPR के लिए उनके निर्देश मानें।", "Avoid moving the rider. Leave the helmet in place unless the dispatcher directs you to remove it for emergency care. If breathing is abnormal or absent, tell the dispatcher immediately and follow their CPR instructions."],
  ["बहते खून पर दबाव दें", "तेज़ खून बह रहा हो तो साफ़ कपड़े से घाव पर दबाव दें। कोई वस्तु घाव में फँसी हो तो उसे न निकालें।", "Press firmly with a clean cloth on heavy bleeding. Leave embedded objects in place and apply pressure around them."],
  ["मदद आने तक साथ रहें", "घायल को गर्म रखें, साँस पर ध्यान दें और खाने-पीने को कुछ न दें।", "Stay with them if it is safe, keep them warm, watch their breathing, and give no food or drink."],
];

export default function Page() {
  return <>
    <section className="page-head"><div><h1><Bi hi="घटनास्थल पर क्या करें" en="Bystander first aid"/></h1>
      <p>सुरक्षित जगह से मदद बुलाएँ।<br/><span lang="en">Call for help from a safe place.</span></p></div></section>
    <div className="call-strip">
      <a href="tel:112" className="call-button"><Icon name="call" size={24}/><strong className="mono">112</strong><span><Bi hi="आपातकालीन कॉल" en="Call emergency services"/></span></a>
      <a href="tel:108" className="call-button ambulance"><Icon name="call" size={24}/><strong className="mono">108</strong><span><Bi hi="एम्बुलेंस" en="Call ambulance"/></span></a>
    </div>
    <div className="guide-grid">
      <section className="panel guide-steps" aria-labelledby="aid-heading">
        <h2 id="aid-heading"><Bi hi="प्राथमिक मदद के कदम" en="First-aid steps"/></h2>
        <ol>{steps.map(([title, hi, en]) => <li key={title}><div><h3 lang="hi">{title}</h3><p lang="hi">{hi}</p><p className="muted" lang="en">{en}</p></div></li>)}</ol>
        <p className="source-links muted"><Bi hi="भारत में प्राथमिक मदद के स्रोत" en="Indian first-aid references"/> Ministry of Health &amp; Family Welfare ASHA emergency training and the Indian Red Cross Society first-aid manual.</p>
      </section>
      <div className="lower-stack">
        <section className="panel dispatcher" aria-labelledby="dispatcher-title">
          <h2 id="dispatcher-title"><Bi hi="फ़ोन पर क्या बताएँ" en="Tell the dispatcher"/></h2>
          <ul>
            <li><Bi hi="सड़क, दिशा और नज़दीकी पहचान" en="Road, direction and nearest landmark or GPS"/></li>
            <li><Bi hi="कितने लोग घायल हैं" en="How many people are injured"/></li>
            <li><Bi hi="होश, साँस, खून और खतरा" en="Responsiveness, breathing, bleeding or danger"/></li>
            <li><Bi hi="आपका वापस कॉल करने का नंबर" en="A number where the dispatcher can reach you"/></li>
          </ul>
        </section>
        <section className="panel good-samaritan">
          <h2><Bi hi="मददगार का अधिकार" en="Good Samaritan protection"/></h2>
          <p lang="hi">भारत के Good Samaritan नियमों के तहत, स्वेच्छा से मदद करने वाला व्यक्ति अपना नाम और पता बताने के लिए बाध्य नहीं है।</p>
          <p className="muted" lang="en">India’s Good Samaritan rules protect voluntary helpers from being compelled to disclose their identity.</p>
          <a className="text-link" href="https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=1660551&lang=2&reg=3">MoRTH Good Samaritan rules <Icon name="external" size={15}/></a>
        </section>
      </div>
    </div>
    <GuideCard/>
  </>;
}
