// Le temps que le suivi demandé arrive : le logo de chargement couvre la page, venu d'un clic (PageLoader attend
// `page-skeleton`) comme d'un email (`data-logo-wait`, utilities.css).
export default function TrackWaiting() {
  return <div className="page-skeleton" data-logo-wait="" />;
}
