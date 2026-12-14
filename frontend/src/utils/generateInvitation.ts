
import { jsPDF } from 'jspdf';

interface InvitationDetails {
  participantName: string;
  participantEmail: string;
  eventName: string;
  eventDescription?: string;
  eventDate: string;
  eventTime: string;
  eventVenue: string;
  registrationId?: string | number;
}

export function generateInvitation(data: InvitationDetails) {
  const pdf = new jsPDF('portrait', 'mm', 'a5');

  const width = 148;
  const height = 210;


  // Background
  pdf.setFillColor(255, 251, 239);
  pdf.rect(0, 0, width, height, 'F');

  // Decorative outer borders
  pdf.setDrawColor(176, 141, 69);
  pdf.setLineWidth(1.2);
  pdf.roundedRect(7, 7, 134, 196, 4, 4, 'S');

  pdf.setLineWidth(0.4);
  pdf.roundedRect(11, 11, 126, 188, 3, 3, 'S');

  // Decorative corner circles
  const corners = [
    [17, 17],
    [131, 17],
    [17, 193],
    [131, 193]
  ];

  pdf.setFillColor(176, 141, 69);

  corners.forEach(([x, y]) => {
    pdf.circle(x, y, 1.5, 'F');
    pdf.circle(x, y, 3, 'S');
  });

  // Top decoration
  pdf.setTextColor(176, 141, 69);
  pdf.setFont('times', 'italic');
  pdf.setFontSize(13);
  pdf.text('An Invitation Especially For You', 74, 29, {
    align: 'center'
  });

  pdf.setDrawColor(176, 141, 69);
  pdf.line(35, 35, 113, 35);

  // Main heading
  pdf.setTextColor(73, 57, 35);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(30);
  pdf.text('YOU ARE INVITED', 74, 51, {
    align: 'center'
  });

  pdf.setFont('times', 'italic');
  pdf.setFontSize(15);
  pdf.setTextColor(176, 141, 69);
  pdf.text('With great pleasure,', 74, 63, {
    align: 'center'
  });

  // Participant name
  pdf.setFont('times', 'bold');
  pdf.setFontSize(23);
  pdf.setTextColor(73, 57, 35);

  const participantLines = pdf.splitTextToSize(
    data.participantName,
    110
  );

  pdf.text(participantLines, 74, 77, {
    align: 'center'
  });

  // Invitation message
  const messageY = 77 + participantLines.length * 10 + 5;

  pdf.setFont('times', 'normal');
  pdf.setFontSize(12);
  pdf.setTextColor(73, 57, 35);

  pdf.text('You are cordially invited to attend', 74, messageY, {
    align: 'center'
  });

  // Event name
  pdf.setFont('times', 'bold');
  pdf.setFontSize(21);
  pdf.setTextColor(176, 141, 69);

  const eventLines = pdf.splitTextToSize(data.eventName, 110);

  const eventY = messageY + 13;

  pdf.text(eventLines, 74, eventY, {
    align: 'center'
  });

  // Event description
  let detailsY = eventY + eventLines.length * 9 + 8;

  if (data.eventDescription) {
    pdf.setFont('times', 'italic');
    pdf.setFontSize(10);
    pdf.setTextColor(90, 80, 65);

    const descriptionLines = pdf.splitTextToSize(
      data.eventDescription,
      105
    );

    pdf.text(descriptionLines, 74, detailsY, {
      align: 'center'
    });

    detailsY += descriptionLines.length * 5 + 7;
  }

  // Event details box
  pdf.setDrawColor(176, 141, 69);
  pdf.setLineWidth(0.5);
  pdf.roundedRect(22, detailsY, 104, 40, 3, 3, 'S');

  pdf.setFont('times', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(73, 57, 35);

  pdf.text(`DATE: ${data.eventDate}`, 74, detailsY + 10, {
    align: 'center'
  });

  pdf.text(`TIME: ${data.eventTime}`, 74, detailsY + 20, {
    align: 'center'
  });

  pdf.text('VENUE', 74, detailsY + 29, {
    align: 'center'
  });

  pdf.setFont('times', 'normal');
  pdf.setFontSize(10);

  const venueLines = pdf.splitTextToSize(data.eventVenue, 90);

  pdf.text(venueLines, 74, detailsY + 35, {
    align: 'center'
  });

  // Registration confirmation
  const confirmationY = detailsY + 53;

  pdf.setFont('times', 'bold');
  pdf.setFontSize(15);
  pdf.setTextColor(176, 141, 69);

  pdf.text('REGISTRATION CONFIRMED', 74, confirmationY, {
    align: 'center'
  });

  // Registration ID
  if (data.registrationId) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(73, 57, 35);

    pdf.text(
      `Registration ID: ${data.registrationId}`,
      74,
      confirmationY + 9,
      { align: 'center' }
    );
  }

  // Footer
  pdf.setFont('times', 'italic');
  pdf.setFontSize(11);
  pdf.setTextColor(73, 57, 35);

  pdf.text('We look forward to welcoming you!', 74, 190, {
    align: 'center'
  });

  // Download PDF
  const fileName = `Invitation_${data.participantName.replace(/\s+/g, '_')}.pdf`;

  pdf.save(fileName);
}
