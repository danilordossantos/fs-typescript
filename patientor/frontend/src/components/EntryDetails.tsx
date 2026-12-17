import { assertNever } from "../utils";
import { Diagnosis, EntryWithAuthor } from "../types";
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeart';
import HealthAndSafetyIcon from '@mui/icons-material/HealthAndSafety';
import HealthRatingBar from "./HealthRatingBar";
import { Box, Button, Card, CardActions, CardContent, List, ListItem, ListItemText, Typography } from "@mui/material";

interface Props {
    entry: EntryWithAuthor;
    diagnoses: Diagnosis[];
    onEdit: () => void;
    // Only passed for admins, who are the only users allowed to delete entries.
    onDelete?: () => void;
}

// One icon per entry type; titleAccess gives it a tooltip and an accessible name.
const EntryTypeIcon = ({ type }: { type: EntryWithAuthor['type'] }) => {
    switch (type) {
        case "Hospital":
            return <LocalHospitalIcon color="error" titleAccess="Hospital" />;
        case "HealthCheck":
            return <MonitorHeartIcon color="primary" titleAccess="Health check" />;
        case "OccupationalHealthcare":
            return <HealthAndSafetyIcon color="secondary" titleAccess="Occupational healthcare" />;
        default:
            return assertNever(type);
    }
};

const EntryDetails = ({ entry, diagnoses, onEdit, onDelete }: Props) => {
    const typeDetails = () => {
        switch (entry.type) {
            case "Hospital":
                return (
                    <>
                        <Typography variant="body1">Discharge: {entry.discharge.date} {entry.discharge.criteria}</Typography>
                    </>
                );
            case "HealthCheck":
                return (
                    <>
                        <HealthRatingBar showText={false} rating={entry.healthCheckRating} />
                    </>
                );
            case "OccupationalHealthcare":
                return (
                    <>
                        <Typography variant="body1">Employer: {entry.employerName}</Typography>
                        {entry.sickLeave && (
                            <Typography variant="body1">
                                Sick Leave: {entry.sickLeave.startDate} - {entry.sickLeave.endDate}
                            </Typography>
                        )}
                    </>
                );
            default:
                return assertNever(entry);
        }
    };

    return (
        <Card variant="outlined" sx={{ mb: 2 }}>
            <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="body1">{entry.date}</Typography>
                    <EntryTypeIcon type={entry.type} />
                </Box>
                <Typography variant="body1">{entry.description}</Typography>
                {entry.diagnosisCodes && (
                    <List dense>
                        {entry.diagnosisCodes.map(code => {
                            const diagnosis = diagnoses.find(d => d.code === code);
                            return (
                                <ListItem key={code}>
                                    <ListItemText primary={code} secondary={diagnosis?.name} />
                                </ListItem>
                            );
                        })}
                    </List>
                )}
                {typeDetails()}
                <Typography variant="body1">diagnosed by {entry.specialist}</Typography>
                {/* Seeded entries have no author on purpose; they are never assigned to a user. */}
                <Typography variant="body2" color="text.secondary">
                    {entry.createdBy ? `Created by ${entry.createdBy.username}` : 'Imported (sample data)'}
                </Typography>
            </CardContent>
            <CardActions>
                <Button size="small" onClick={onEdit}>Edit</Button>
                {onDelete && <Button size="small" color="error" onClick={onDelete}>Delete</Button>}
            </CardActions>
        </Card>
    );

};



export default EntryDetails;
