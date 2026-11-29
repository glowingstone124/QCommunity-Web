import { Link } from 'react-router-dom'
import './HomeFeatureTile.css'

export interface HomeFeatureTileProps {
    description: string
    icon: string
    title: string
    to: string
}

export function HomeFeatureTile({ description, icon, title, to }: HomeFeatureTileProps) {
    return (
        <Link to={to} className="home-feature-tile">
            <div className="home-feature-tile__icon">{icon}</div>
            <div>
                <h2>{title}</h2>
                <p>{description}</p>
            </div>
        </Link>
    )
}

export default HomeFeatureTile
