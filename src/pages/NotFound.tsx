import { Link } from 'react-router-dom';
import { Empty, Page } from '../components/ui';
export const NotFound = () => <Page title="Page not found"><Empty title="There’s nothing at this address" action={<Link className="btn btn-primary" to="/market">Browse the market</Link>} /></Page>;
